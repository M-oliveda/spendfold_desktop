/** The part of Electron's `app` that {@link claimSingleInstance} uses. */
export interface ISingleInstanceApp {
  requestSingleInstanceLock: () => boolean;
  on: (event: "second-instance", listener: () => void) => unknown;
  quit: () => void;
}

/** The part of a `BrowserWindow` that {@link focusWindow} uses. */
export interface IFocusableWindow {
  isDestroyed: () => boolean;
  isMinimized: () => boolean;
  restore: () => void;
  show: () => void;
  focus: () => void;
}

/**
 * Makes this the only running instance for its data folder (MASTERPLAN 4.1:
 * the database must have one writer). Electron keys the lock on the
 * `userData` folder. A second launch quits at once, and the first instance
 * brings its window forward.
 *
 * @returns `false` when another instance holds the lock; this one is
 *   quitting and must not start.
 */
export function claimSingleInstance(
  app: ISingleInstanceApp,
  onSecondInstance: () => void
): boolean {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return false;
  }
  app.on("second-instance", onSecondInstance);
  return true;
}

/** Restores, shows and focuses `window`, when there is one. */
export function focusWindow(window: IFocusableWindow | undefined): void {
  if (window === undefined || window.isDestroyed()) {
    return;
  }
  if (window.isMinimized()) {
    window.restore();
  }
  window.show();
  window.focus();
}
