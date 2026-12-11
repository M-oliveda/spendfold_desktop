import type { ILogger } from "../lib/logger.ts";

/** Why a renderer or child process ended, as Electron reports it. */
export interface IGoneDetails {
  readonly reason: string;
  readonly exitCode: number;
  /** Set for child processes, such as `GPU` or `Utility`. */
  readonly type?: string;
}

/** The part of Node's `process` that {@link logProcessFailures} uses. */
export interface IProcessEvents {
  on: ((
    event: "uncaughtException",
    listener: (error: Error) => void
  ) => unknown) &
    ((
      event: "unhandledRejection",
      listener: (reason: unknown) => void
    ) => unknown);
}

/** The part of Electron's `app` that {@link logProcessFailures} uses. */
export interface IAppProcessEvents {
  on: ((
    event: "render-process-gone",
    listener: (event: unknown, contents: unknown, details: IGoneDetails) => void
  ) => unknown) &
    ((
      event: "child-process-gone",
      listener: (event: unknown, details: IGoneDetails) => void
    ) => unknown);
}

/**
 * Logs crashes and unhandled errors (MASTERPLAN 4.11). Nothing is uploaded:
 * Electron's `crashReporter` is never started. Errors are logged through the
 * redacting logger, which keeps their name and stack frames only. The
 * recovery screen the user sees arrives with the shell (Phase 4).
 */
export function logProcessFailures(
  processEvents: IProcessEvents,
  appEvents: IAppProcessEvents,
  logger: ILogger
): void {
  processEvents.on("uncaughtException", (error) => {
    logger.error("uncaught exception", { error });
  });
  processEvents.on("unhandledRejection", (error) => {
    logger.error("unhandled rejection", { error });
  });
  appEvents.on("render-process-gone", (_event, _contents, details) => {
    logger.error("renderer process gone", {
      reason: details.reason,
      exitCode: details.exitCode,
    });
  });
  appEvents.on("child-process-gone", (_event, details) => {
    logger.error("child process gone", {
      type: details.type,
      reason: details.reason,
      exitCode: details.exitCode,
    });
  });
}
