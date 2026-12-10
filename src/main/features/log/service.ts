import type { LogWrite, LogWriteResult } from "../../../shared/schemas/log.ts";
import type { IClock } from "../../lib/clock.ts";
import type { ILogger } from "../../lib/logger.ts";

/** Steady rate of renderer entries kept, per second. */
export const LOG_RATE_PER_SECOND = 20;

/** Entries the renderer may send at once before the rate applies. */
export const LOG_BURST = 50;

/** What {@link createLogService} needs. */
export interface ILogServiceDeps {
  readonly logger: ILogger;
  readonly clock: IClock;
  readonly ratePerSecond?: number;
  readonly burst?: number;
}

/** Writes renderer log entries (`log:write`). */
export interface ILogService {
  write: (entry: LogWrite) => LogWriteResult;
}

/**
 * Creates the renderer log service (MASTERPLAN 4.11). A token bucket limits
 * the rate, so a render loop cannot flood the disk; dropped entries are
 * counted and reported once the next entry gets through. Context is nested
 * under `context`, so it can never overwrite `source` or the metadata, and
 * the logger still redacts it.
 */
export function createLogService(deps: ILogServiceDeps): ILogService {
  const rate = deps.ratePerSecond ?? LOG_RATE_PER_SECOND;
  const burst = deps.burst ?? LOG_BURST;
  let tokens = burst;
  let refilledAt = deps.clock.now().getTime();
  let dropped = 0;

  return {
    write: (entry) => {
      const now = deps.clock.now().getTime();
      tokens = Math.min(burst, tokens + ((now - refilledAt) / 1000) * rate);
      refilledAt = now;
      if (tokens < 1) {
        dropped += 1;
        return { accepted: false };
      }
      tokens -= 1;
      if (dropped > 0) {
        deps.logger.warn("renderer log entries dropped", { count: dropped });
        dropped = 0;
      }
      deps.logger[entry.level](entry.message, {
        source: "renderer",
        ...(entry.context === undefined ? {} : { context: entry.context }),
      });
      return { accepted: true };
    },
  };
}
