/** The part of Electron's `powerMonitor` the session listens to. */
export interface IPowerSource {
  on: (event: "suspend" | "lock-screen", listener: () => void) => unknown;
}

/**
 * Locks the session when the system sleeps or its screen locks (MASTERPLAN
 * 4.5). Electron emits `lock-screen` on macOS and Windows only, so on Linux
 * only sleep locks the session.
 * https://github.com/electron/electron/blob/v45.2.3/docs/api/power-monitor.md
 */
export function lockOnPowerEvents(
  source: IPowerSource,
  lock: () => void
): void {
  source.on("suspend", lock);
  source.on("lock-screen", lock);
}
