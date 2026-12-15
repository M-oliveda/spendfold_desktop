import { randomUUID } from "node:crypto";

import { ERROR_CODES } from "../../shared/errors.ts";
import { CONTRACT_CHANNELS } from "../../shared/ipc/channels.ts";
import { fail, ok } from "../../shared/ipc/envelope.ts";
import { hasRole } from "../../shared/roles.ts";
import { toErrorData } from "../lib/app-error.ts";

import type { ContractChannel } from "../../shared/ipc/channels.ts";
import type {
  ChannelOutput,
  IChannelSpec,
  IpcContract,
  Sender,
} from "../../shared/ipc/contract.ts";
import type { IValidationIssue, Result } from "../../shared/ipc/envelope.ts";
import type { z } from "../../shared/zod.ts";
import type { IClock } from "../lib/clock.ts";
import type { ILogger } from "../lib/logger.ts";
import type { ISession, ISessionReader } from "../session/session-reader.ts";
import type { ISenderFrame } from "./sender-guard.ts";

/** The part of Electron's `IpcMainInvokeEvent` the router reads. */
export interface IIpcInvokeEvent {
  readonly senderFrame: ISenderFrame | null;
}

/** The part of Electron's `ipcMain` the router uses. */
export interface IIpcMain {
  handle: (
    channel: string,
    listener: (event: IIpcInvokeEvent, input: unknown) => Promise<unknown>
  ) => void;
  removeHandler: (channel: string) => void;
}

/** What a handler gets besides its input. */
export interface ICallContext {
  /** Ties together every log line of one call. */
  readonly correlationId: string;
  /** A logger that adds the channel and correlation id. */
  readonly logger: ILogger;
  /** The caller's session; `null` only on `PUBLIC` channels while locked. */
  readonly session: ISession | null;
}

/** Serves one channel with its already-validated input. */
export type ChannelHandler<C extends ContractChannel> = (
  input: z.output<IpcContract[C]["input"]>,
  context: ICallContext
) => ChannelOutput<C> | Promise<ChannelOutput<C>>;

/** One handler per contract channel; a missing one fails to compile. */
export type ChannelHandlers = {
  readonly [C in ContractChannel]: ChannelHandler<C>;
};

/** What {@link createIpcRouter} needs. */
export interface IIpcRouterOptions {
  readonly ipcMain: IIpcMain;
  readonly contract: Readonly<Record<ContractChannel, IChannelSpec>>;
  readonly handlers: ChannelHandlers;
  /**
   * Whether `frame` is the window the channel belongs to (the main window,
   * or the print window for `sender: "print"` channels).
   */
  readonly isTrustedSender: (
    frame: ISenderFrame | null,
    sender: Sender
  ) => boolean;
  readonly session: ISessionReader;
  readonly logger: ILogger;
  readonly clock: IClock;
  /**
   * Checks every result against the channel's output schema, which catches
   * leaks such as a password field (MASTERPLAN 4.2 step 6). On in
   * development and tests.
   */
  readonly validateOutput: boolean;
  /** Creates correlation ids; `crypto.randomUUID` by default. */
  readonly createId?: () => string;
}

/** A registered router. */
export interface IIpcRouter {
  /** Removes every handler, for tests and a clean shutdown. */
  readonly dispose: () => void;
}

function toIssues(error: z.ZodError): readonly IValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map((part) =>
      typeof part === "symbol" ? String(part) : part
    ),
    code: issue.code,
  }));
}

/**
 * Registers one `ipcMain.handle` per contract channel and nothing else
 * (MASTERPLAN 4.2, ADR 0006). Every call runs, in this order: sender check →
 * input validation → session, role and password change → handler → output
 * validation → result envelope. Nothing is thrown to the renderer: errors
 * travel as data, and each call logs one line with its outcome and duration.
 */
export function createIpcRouter(options: IIpcRouterOptions): IIpcRouter {
  const createId = options.createId ?? randomUUID;

  async function call(
    channel: ContractChannel,
    event: IIpcInvokeEvent,
    rawInput: unknown,
    correlationId: string,
    logger: ILogger
  ): Promise<Result<unknown>> {
    const spec = options.contract[channel];
    if (!options.isTrustedSender(event.senderFrame, spec.sender ?? "main")) {
      logger.warn("ipc sender rejected");
      return fail({ code: ERROR_CODES.SENDER_REJECTED });
    }

    const input = spec.input.safeParse(rawInput);
    if (!input.success) {
      return fail({
        code: ERROR_CODES.VALIDATION_FAILED,
        issues: toIssues(input.error),
      });
    }

    const session = options.session.current();
    if (spec.access !== "PUBLIC") {
      if (session === null) {
        return fail({ code: ERROR_CODES.SESSION_LOCKED });
      }
      if (!hasRole(session.role, spec.access)) {
        return fail({ code: ERROR_CODES.FORBIDDEN });
      }
      if (
        session.mustChangePassword &&
        spec.allowWhilePasswordChange !== true
      ) {
        return fail({ code: ERROR_CODES.PASSWORD_CHANGE_REQUIRED });
      }
    }

    // The handlers map is keyed by channel, so this handler takes this
    // channel's input; TypeScript cannot follow that through a union.
    const handler = options.handlers[channel] as (
      input: unknown,
      context: ICallContext
    ) => unknown;
    let data: unknown;
    try {
      data = await handler(input.data, { correlationId, logger, session });
    } catch (error) {
      const errorData = toErrorData(error);
      if (errorData.code === ERROR_CODES.UNEXPECTED) {
        logger.error("ipc handler failed", { error });
      }
      return fail(errorData);
    }

    if (options.validateOutput) {
      const output = spec.output.safeParse(data);
      if (!output.success) {
        // The data itself is never logged: it is what failed the check.
        logger.error("ipc output failed validation", {
          issues: toIssues(output.error),
        });
        return fail({ code: ERROR_CODES.UNEXPECTED });
      }
      return ok(output.data);
    }
    return ok(data);
  }

  for (const channel of CONTRACT_CHANNELS) {
    options.ipcMain.handle(channel, async (event, rawInput) => {
      const correlationId = createId();
      const logger = options.logger.child({ channel, correlationId });
      const started = options.clock.now().getTime();
      const result = await call(
        channel,
        event,
        rawInput,
        correlationId,
        logger
      );
      logger.info("ipc call", {
        outcome: result.ok ? "ok" : result.error.code,
        durationMs: options.clock.now().getTime() - started,
      });
      return result;
    });
  }

  return {
    dispose: () => {
      for (const channel of CONTRACT_CHANNELS) {
        options.ipcMain.removeHandler(channel);
      }
    },
  };
}
