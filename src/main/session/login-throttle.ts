import { ERROR_CODES } from "../../shared/errors.ts";
import { AppError } from "../lib/app-error.ts";

import type { IClock } from "../lib/clock.ts";

/** Longest wait between attempts, in seconds (MASTERPLAN 4.5). */
export const MAX_DELAY_SECONDS = 30;

/** Codes that count as a failed attempt. */
const FAILURES: ReadonlySet<string> = new Set([
  ERROR_CODES.AUTH_INVALID_CREDENTIALS,
  ERROR_CODES.RECOVERY_KEY_INVALID,
]);

/**
 * The growing delay after failed sign-ins (MASTERPLAN 4.5): after the n-th
 * failure in a row, the next attempt waits 2^(n-1) seconds, at most 30.
 * The counter lives in memory: the real protection against guessing is
 * Argon2id's cost, which a restart does not reset.
 */
export interface ILoginThrottle {
  /**
   * Runs one attempt. An attempt too early, or while another is running, is
   * refused with `AUTH_THROTTLED` and `params.retryAfterSeconds`. A failure
   * (see the codes above) adds to the delay; a success clears it.
   */
  attempt: <T>(work: () => Promise<T>) => Promise<T>;
}

/** The delay after `failures` failed attempts in a row, in seconds. */
export function delaySeconds(failures: number): number {
  return failures === 0 ? 0 : Math.min(2 ** (failures - 1), MAX_DELAY_SECONDS);
}

/** Creates the throttle shared by sign-in, recovery and confirmations. */
export function createLoginThrottle(clock: IClock): ILoginThrottle {
  let failures = 0;
  let lastFailureAt = 0;
  let running = false;

  return {
    attempt: async (work) => {
      const waitMs =
        lastFailureAt + delaySeconds(failures) * 1000 - clock.now().getTime();
      if (running || waitMs > 0) {
        throw new AppError("AUTH_THROTTLED", {
          params: { retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)) },
        });
      }
      running = true;
      try {
        const result = await work();
        failures = 0;
        return result;
      } catch (error) {
        if (error instanceof AppError && FAILURES.has(error.code)) {
          failures += 1;
          lastFailureAt = clock.now().getTime();
        }
        throw error;
      } finally {
        running = false;
      }
    },
  };
}
