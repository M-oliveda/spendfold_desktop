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

/** Signals that ask the app to quit: system shutdown, `kill`, Ctrl+C. */
export const QUIT_SIGNALS = ["SIGTERM", "SIGINT", "SIGHUP"] as const;

/** One of {@link QUIT_SIGNALS}. */
export type QuitSignal = (typeof QUIT_SIGNALS)[number];

/** The part of Node's `process` that {@link quitOnSignals} uses. */
export interface ISignalEvents {
  once: (event: QuitSignal, listener: () => void) => unknown;
}

/**
 * Quits through Electron's normal path on a quit signal, so `will-quit`
 * runs: the log is flushed now, and the database is closed once it exists
 * (MASTERPLAN 4.5). Without a listener, Node ends the process at once. The
 * listener runs once per signal: a second signal while quitting hangs gets
 * Node's default and ends the process.
 */
export function quitOnSignals(
  signalEvents: ISignalEvents,
  quit: () => void,
  logger: ILogger
): void {
  for (const signal of QUIT_SIGNALS) {
    signalEvents.once(signal, () => {
      logger.info("quit signal received", { signal });
      quit();
    });
  }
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
