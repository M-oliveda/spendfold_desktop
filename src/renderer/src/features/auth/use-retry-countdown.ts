import { useEffect, useState } from "react";

import { IpcError } from "@/lib/ipc.ts";
import { ERROR_CODES } from "@shared/errors.ts";

/**
 * Seconds left before another sign-in attempt is accepted, after main
 * answered `AUTH_THROTTLED` (MASTERPLAN 4.5 login delay); 0 otherwise.
 */
export function useRetryCountdown(error: Error | null): number {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const wait =
      error instanceof IpcError && error.code === ERROR_CODES.AUTH_THROTTLED
        ? Number(error.params?.retryAfterSeconds ?? 1)
        : 0;
    setSeconds(wait);
    if (wait === 0) {
      return undefined;
    }
    const timer = setInterval(() => {
      setSeconds((left) => Math.max(0, left - 1));
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [error]);

  return seconds;
}
