/** The timer functions auto-lock needs, injected for tests. */
export interface ITimers {
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

/** Locks the session after a period without activity in Spendfold. */
export interface IAutoLock {
  /** (Re)starts the countdown with the current setting. */
  start: () => void;
  /** Activity in the window: restarts the countdown while it runs. */
  touch: () => void;
  /** Stops the countdown (on lock). */
  stop: () => void;
}

/** What {@link createAutoLock} needs. */
export interface IAutoLockDeps {
  readonly timers: ITimers;
  /** `settings.auto_lock_minutes`; `null` turns auto-lock off. */
  readonly minutes: () => number | null;
  readonly onIdle: () => void;
}

/**
 * Auto-lock (MASTERPLAN 2.4, owner decision Phase 5): inactivity means no
 * keyboard or pointer use in Spendfold's window, reported by the renderer
 * through `session:touch`, not the system's idle time.
 */
export function createAutoLock(deps: IAutoLockDeps): IAutoLock {
  let handle: unknown;
  let running = false;

  function clear(): void {
    if (handle !== undefined) {
      deps.timers.clearTimeout(handle);
      handle = undefined;
    }
  }

  function start(): void {
    clear();
    const minutes = deps.minutes();
    running = minutes !== null;
    if (minutes !== null) {
      handle = deps.timers.setTimeout(() => {
        handle = undefined;
        running = false;
        deps.onIdle();
      }, minutes * 60_000);
    }
  }

  return {
    start,
    touch: () => {
      if (running) {
        start();
      }
    },
    stop: () => {
      running = false;
      clear();
    },
  };
}
