import { describe, expect, it, vi } from "vitest";

import { CONTRACT_CHANNELS } from "../../shared/ipc/channels.ts";
import { ipcContract } from "../../shared/ipc/contract.ts";
import { z } from "../../shared/zod.ts";
import { AppError } from "../lib/app-error.ts";
import { createIpcRouter } from "./router.ts";

import type { ContractChannel } from "../../shared/ipc/channels.ts";
import type { IChannelSpec } from "../../shared/ipc/contract.ts";
import type { ILogger, LogMeta } from "../lib/logger.ts";
import type { ISession } from "../session/session-reader.ts";
import type {
  ChannelHandlers,
  IIpcInvokeEvent,
  IIpcMain,
  IIpcRouterOptions,
} from "./router.ts";

type Listener = (event: IIpcInvokeEvent, input: unknown) => Promise<unknown>;

interface IFakeLogger extends ILogger {
  readonly lines: { level: string; message: string; meta: LogMeta }[];
}

function fakeLogger(
  lines: IFakeLogger["lines"] = [],
  bound: LogMeta = {}
): IFakeLogger {
  const at =
    (level: string) =>
    (message: string, meta: LogMeta = {}): void => {
      lines.push({ level, message, meta: { ...bound, ...meta } });
    };
  return {
    lines,
    error: at("error"),
    warn: at("warn"),
    info: at("info"),
    debug: at("debug"),
    child: (meta) => fakeLogger(lines, { ...bound, ...meta }),
  };
}

function fakeIpcMain(): IIpcMain & { listeners: Map<string, Listener> } {
  const listeners = new Map<string, Listener>();
  return {
    listeners,
    handle: (channel, listener) => {
      listeners.set(channel, listener);
    },
    removeHandler: vi.fn((channel: string) => {
      listeners.delete(channel);
    }),
  };
}

const APP_INFO = {
  version: "0.1.0",
  env: "local",
  platform: "linux",
  language: "en",
  regionalLocale: "en-US",
} as const;

const UI_PREFERENCES = {
  theme: "system",
  language: "en",
  sidebarCollapsed: false,
} as const;

function unused(): never {
  throw new Error("not called in these tests");
}

// The channels these tests do not exercise, so every handler set is complete.
const OTHER_HANDLERS = {
  "preferences:get": () => UI_PREFERENCES,
  "preferences:update": () => UI_PREFERENCES,
  "session:getState": unused,
  "session:touch": unused,
  "setup:prepare": unused,
  "setup:complete": unused,
  "auth:signIn": unused,
  "auth:recover": unused,
  "auth:changePassword": unused,
  "auth:lock": unused,
  "users:list": unused,
  "users:create": unused,
  "users:update": unused,
  "users:setActive": unused,
  "users:resetPassword": unused,
  "users:regenerateRecoveryKey": unused,
  "clipboard:writeRecoveryKey": unused,
  "families:list": unused,
  "families:options": unused,
  "families:create": unused,
  "families:update": unused,
  "families:delete": unused,
  "families:exportCsv": unused,
  "classes:list": unused,
  "classes:options": unused,
  "classes:create": unused,
  "classes:update": unused,
  "classes:delete": unused,
  "classes:exportCsv": unused,
  "expenses:list": unused,
  "expenses:get": unused,
  "expenses:create": unused,
  "expenses:update": unused,
  "expenses:delete": unused,
  "expenses:exportCsv": unused,
  "attachments:get": unused,
  "attachments:saveCopy": unused,
  "settings:get": unused,
  "settings:update": unused,
  "settings:openDataFolder": unused,
  "audit:list": unused,
  "audit:exportCsv": unused,
  "backup:export": unused,
  "backup:inspect": unused,
  "backup:import": unused,
  "backup:discard": unused,
  "dashboard:get": unused,
  "reports:get": unused,
  "reports:exportCsv": unused,
  "print:expenses": unused,
  "print:report": unused,
  "printout:getModel": unused,
  "printout:rendered": () => null,
};

const TRUSTED_FRAME = { origin: "app://spendfold" };
const PRINT_FRAME = { origin: "app://spendfold" };
const TRUSTED: IIpcInvokeEvent = { senderFrame: TRUSTED_FRAME };

function setup(
  overrides: Omit<Partial<IIpcRouterOptions>, "session" | "handlers"> & {
    readonly session?: ISession | null;
    readonly access?: IChannelSpec["access"];
    readonly allowWhilePasswordChange?: true;
    readonly handlers?: Partial<ChannelHandlers>;
  } = {}
): {
  call: (
    channel: ContractChannel,
    input?: unknown,
    event?: IIpcInvokeEvent
  ) => Promise<unknown>;
  logger: IFakeLogger;
  ipcMain: ReturnType<typeof fakeIpcMain>;
  dispose: () => void;
} {
  const ipcMain = fakeIpcMain();
  const logger = fakeLogger();
  const contract = {
    ...ipcContract,
    "app:getInfo": {
      ...ipcContract["app:getInfo"],
      access: overrides.access ?? "PUBLIC",
      ...(overrides.allowWhilePasswordChange === undefined
        ? {}
        : { allowWhilePasswordChange: overrides.allowWhilePasswordChange }),
    },
  };
  let tick = 0;
  const router = createIpcRouter({
    ipcMain,
    contract,
    handlers: {
      "app:getInfo": () => APP_INFO,
      "log:write": () => ({ accepted: true }),
      ...OTHER_HANDLERS,
      ...overrides.handlers,
    },
    isTrustedSender: (frame, sender) =>
      frame === (sender === "print" ? PRINT_FRAME : TRUSTED_FRAME),
    session: { current: () => overrides.session ?? null },
    logger,
    clock: { now: () => new Date((tick += 5)) },
    validateOutput: overrides.validateOutput ?? true,
    createId: () => "id-1",
  });
  const call = async (
    channel: ContractChannel,
    input?: unknown,
    event: IIpcInvokeEvent = TRUSTED
  ): Promise<unknown> => {
    const listener = ipcMain.listeners.get(channel);
    if (listener === undefined) {
      throw new Error(`No handler for ${channel}`);
    }
    return listener(event, input);
  };
  return { call, logger, ipcMain, dispose: router.dispose };
}

describe("createIpcRouter", () => {
  it("registers exactly the contract channels", () => {
    const { ipcMain } = setup();
    expect([...ipcMain.listeners.keys()].sort()).toStrictEqual(
      [...CONTRACT_CHANNELS].sort()
    );
  });

  it("removes every handler on dispose", () => {
    const { ipcMain, dispose } = setup();
    dispose();
    expect(ipcMain.listeners.size).toBe(0);
    expect(ipcMain.removeHandler).toHaveBeenCalledTimes(
      CONTRACT_CHANNELS.length
    );
  });

  it("returns the handler's data in an ok envelope", async () => {
    const { call } = setup();
    await expect(call("app:getInfo")).resolves.toStrictEqual({
      ok: true,
      data: APP_INFO,
    });
  });

  it("logs one line per call with outcome, duration and correlation id", async () => {
    const { call, logger } = setup();
    await call("app:getInfo");
    expect(logger.lines).toStrictEqual([
      {
        level: "info",
        message: "ipc call",
        meta: {
          channel: "app:getInfo",
          correlationId: "id-1",
          outcome: "ok",
          durationMs: 5,
        },
      },
    ]);
  });

  describe("sender check (step 1)", () => {
    it.each([
      ["a null frame", { senderFrame: null }],
      ["another frame", { senderFrame: { origin: "app://spendfold" } }],
    ])("rejects %s before anything else runs", async (_name, event) => {
      const handler = vi.fn();
      const { call, logger } = setup({
        handlers: { "log:write": handler },
      });
      await expect(
        call("log:write", "not even valid", event)
      ).resolves.toStrictEqual({ ok: false, error: { code: "SPF-3003" } });
      expect(handler).not.toHaveBeenCalled();
      expect(logger.lines.map((line) => line.message)).toStrictEqual([
        "ipc sender rejected",
        "ipc call",
      ]);
      expect(logger.lines[1]?.meta.outcome).toBe("SPF-3003");
    });

    it("keeps the print window to its own channels", async () => {
      const session: ISession = {
        userId: 1,
        role: "VIEWER",
        mustChangePassword: false,
      };
      const { call } = setup({ session });
      const fromPrint = { senderFrame: PRINT_FRAME };
      await expect(
        call("printout:rendered", undefined, fromPrint)
      ).resolves.toStrictEqual({ ok: true, data: null });
      await expect(
        call("printout:rendered", undefined, TRUSTED)
      ).resolves.toStrictEqual({ ok: false, error: { code: "SPF-3003" } });
      await expect(
        call("app:getInfo", undefined, fromPrint)
      ).resolves.toStrictEqual({ ok: false, error: { code: "SPF-3003" } });
    });
  });

  describe("input validation (step 3)", () => {
    it("returns VALIDATION_FAILED with the field issues", async () => {
      const handler = vi.fn();
      const { call } = setup({ handlers: { "log:write": handler } });
      await expect(
        call("log:write", { level: "loud", message: "" })
      ).resolves.toStrictEqual({
        ok: false,
        error: {
          code: "SPF-2001",
          issues: [
            { path: ["level"], code: "invalid_value" },
            { path: ["message"], code: "too_small" },
          ],
        },
      });
      expect(handler).not.toHaveBeenCalled();
    });

    it("turns symbol path parts into strings", async () => {
      const symbol = Symbol("field");
      const contract: Readonly<Record<ContractChannel, IChannelSpec>> = {
        ...ipcContract,
        "log:write": {
          ...ipcContract["log:write"],
          input: z.custom(() => false, { path: [symbol] }),
        },
      };
      const ipcMain = fakeIpcMain();
      createIpcRouter({
        ipcMain,
        contract,
        handlers: {
          "app:getInfo": () => APP_INFO,
          "log:write": () => ({ accepted: true }),
          ...OTHER_HANDLERS,
        },
        isTrustedSender: () => true,
        session: { current: () => null },
        logger: fakeLogger(),
        clock: { now: () => new Date(0) },
        validateOutput: false,
      });
      const listener = ipcMain.listeners.get("log:write");
      await expect(listener?.(TRUSTED, {})).resolves.toMatchObject({
        error: { issues: [{ path: ["Symbol(field)"] }] },
      });
    });

    it("passes the parsed input and the call context to the handler", async () => {
      const handler = vi.fn(() => ({ accepted: true }));
      const session = {
        userId: 4,
        role: "VIEWER",
        mustChangePassword: false,
      } as const;
      const { call } = setup({ session, handlers: { "log:write": handler } });
      await call("log:write", { level: "info", message: "hi" });
      expect(handler).toHaveBeenCalledWith(
        { level: "info", message: "hi" },
        expect.objectContaining({ correlationId: "id-1", session })
      );
    });
  });

  describe("session and role (step 4)", () => {
    it("lets PUBLIC channels through while locked", async () => {
      const { call } = setup({ access: "PUBLIC", session: null });
      await expect(call("app:getInfo")).resolves.toMatchObject({ ok: true });
    });

    it("answers SESSION_LOCKED without a session", async () => {
      const { call } = setup({ access: "VIEWER", session: null });
      await expect(call("app:getInfo")).resolves.toStrictEqual({
        ok: false,
        error: { code: "SPF-3001" },
      });
    });

    it("answers FORBIDDEN for a role below the channel's", async () => {
      const { call } = setup({
        access: "ADMIN",
        session: { userId: 2, role: "EDITOR", mustChangePassword: false },
      });
      await expect(call("app:getInfo")).resolves.toStrictEqual({
        ok: false,
        error: { code: "SPF-3002" },
      });
    });

    it("allows a role at or above the channel's", async () => {
      const { call } = setup({
        access: "EDITOR",
        session: { userId: 1, role: "ADMIN", mustChangePassword: false },
      });
      await expect(call("app:getInfo")).resolves.toMatchObject({ ok: true });
    });
  });

  describe("password change (step 4)", () => {
    const pending = {
      userId: 3,
      role: "ADMIN",
      mustChangePassword: true,
    } as const;

    it("answers PASSWORD_CHANGE_REQUIRED until the password is changed", async () => {
      const { call } = setup({ access: "VIEWER", session: pending });
      await expect(call("app:getInfo")).resolves.toStrictEqual({
        ok: false,
        error: { code: "SPF-3005" },
      });
    });

    it("lets channels marked for it through", async () => {
      const { call } = setup({
        access: "VIEWER",
        session: pending,
        allowWhilePasswordChange: true,
      });
      await expect(call("app:getInfo")).resolves.toMatchObject({ ok: true });
    });

    it("never blocks PUBLIC channels", async () => {
      const { call } = setup({ access: "PUBLIC", session: pending });
      await expect(call("app:getInfo")).resolves.toMatchObject({ ok: true });
    });
  });

  describe("handler errors (step 5)", () => {
    it("returns an AppError's code without logging it as a failure", async () => {
      const { call, logger } = setup({
        handlers: {
          "app:getInfo": () => {
            throw new AppError("FORBIDDEN", { params: { action: "x" } });
          },
        },
      });
      await expect(call("app:getInfo")).resolves.toStrictEqual({
        ok: false,
        error: { code: "SPF-3002", params: { action: "x" } },
      });
      expect(logger.lines.some((line) => line.level === "error")).toBe(false);
    });

    it("hides an unexpected error behind SPF-9001 and logs it", async () => {
      const failure = new Error("SQLITE_CORRUPT /Users/ana/x.db");
      const { call, logger } = setup({
        handlers: {
          "app:getInfo": () => Promise.reject(failure),
        },
      });
      await expect(call("app:getInfo")).resolves.toStrictEqual({
        ok: false,
        error: { code: "SPF-9001" },
      });
      expect(logger.lines[0]).toMatchObject({
        level: "error",
        message: "ipc handler failed",
        meta: { error: failure },
      });
    });
  });

  describe("output validation (step 6)", () => {
    it("blocks a result with extra fields and never logs its data", async () => {
      const { call, logger } = setup({
        handlers: {
          "app:getInfo": () => ({ ...APP_INFO, password: "hunter2" }),
        },
      });
      await expect(call("app:getInfo")).resolves.toStrictEqual({
        ok: false,
        error: { code: "SPF-9001" },
      });
      expect(JSON.stringify(logger.lines)).not.toContain("hunter2");
      expect(logger.lines[0]?.message).toBe("ipc output failed validation");
    });

    it("returns the data unchecked when output validation is off", async () => {
      const leaky = { ...APP_INFO, extra: 1 };
      const { call } = setup({
        validateOutput: false,
        handlers: { "app:getInfo": () => leaky },
      });
      await expect(call("app:getInfo")).resolves.toStrictEqual({
        ok: true,
        data: leaky,
      });
    });
  });

  it("uses crypto.randomUUID for correlation ids by default", async () => {
    const ipcMain = fakeIpcMain();
    const logger = fakeLogger();
    createIpcRouter({
      ipcMain,
      contract: ipcContract,
      handlers: {
        "app:getInfo": () => APP_INFO,
        "log:write": () => ({ accepted: true }),
        ...OTHER_HANDLERS,
      },
      isTrustedSender: () => true,
      session: { current: () => null },
      logger,
      clock: { now: () => new Date(0) },
      validateOutput: true,
    });
    await ipcMain.listeners.get("app:getInfo")?.(TRUSTED, undefined);
    expect(logger.lines[0]?.meta.correlationId).toMatch(/^[0-9a-f-]{36}$/u);
  });
});
