import type { WindowState } from "../../shared/schemas/preferences.ts";

/** A rectangle in screen pixels. */
export interface IRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A size in pixels. */
export interface ISize {
  readonly width: number;
  readonly height: number;
}

/** What the window opens with. */
export interface IRestoredState {
  /** `undefined` means the default size, centered by the OS. */
  readonly bounds: IRect | undefined;
  readonly maximized: boolean;
}

/** Part of a saved window must show on a display for it to be restored. */
const MIN_VISIBLE = 100;

function overlap(a: IRect, b: IRect): ISize {
  return {
    width: Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
    height: Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Decides where the window reopens (MASTERPLAN 4.6: size and position are
 * remembered). Saved bounds are used only when at least 100 × 100 px of them
 * fall on a display's work area, so a window last seen on a monitor that is
 * gone does not open off-screen. They are then shrunk to that work area
 * (never below `minimum`) and moved fully inside it.
 */
export function restoreWindowState(
  saved: WindowState | undefined,
  workAreas: readonly IRect[],
  minimum: ISize
): IRestoredState {
  if (saved === undefined) {
    return { bounds: undefined, maximized: false };
  }
  const area = workAreas.find((candidate) => {
    const shared = overlap(saved, candidate);
    return shared.width >= MIN_VISIBLE && shared.height >= MIN_VISIBLE;
  });
  if (area === undefined) {
    return { bounds: undefined, maximized: saved.maximized };
  }
  const width = Math.max(minimum.width, Math.min(saved.width, area.width));
  const height = Math.max(minimum.height, Math.min(saved.height, area.height));
  return {
    bounds: {
      x: clamp(saved.x, area.x, Math.max(area.x, area.x + area.width - width)),
      y: clamp(
        saved.y,
        area.y,
        Math.max(area.y, area.y + area.height - height)
      ),
      width,
      height,
    },
    maximized: saved.maximized,
  };
}

/** The part of a `BrowserWindow` that {@link trackWindowState} uses. */
export interface ITrackedWindow {
  // One signature per event, as Electron declares them.
  on: ((event: "resize", listener: () => void) => unknown) &
    ((event: "move", listener: () => void) => unknown) &
    ((event: "close", listener: () => void) => unknown);
  getNormalBounds: () => IRect;
  isMaximized: () => boolean;
}

/** Saves after the window stops moving or resizing for this long. */
export const SAVE_DELAY_MS = 500;

/**
 * Saves the window's position and size: shortly after it stops moving or
 * resizing, and at once when it closes. The normal (not maximized) bounds
 * are saved, with the maximized flag, so un-maximizing after a restart
 * returns to the user's size.
 */
export function trackWindowState(
  window: ITrackedWindow,
  save: (state: WindowState) => void
): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const saveNow = (): void => {
    clearTimeout(timer);
    timer = undefined;
    const bounds = window.getNormalBounds();
    save({
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.round(bounds.width),
      height: Math.round(bounds.height),
      maximized: window.isMaximized(),
    });
  };
  const saveLater = (): void => {
    clearTimeout(timer);
    timer = setTimeout(saveNow, SAVE_DELAY_MS);
  };
  window.on("resize", saveLater);
  window.on("move", saveLater);
  window.on("close", saveNow);
}
