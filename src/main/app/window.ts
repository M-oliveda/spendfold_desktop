import { join } from "node:path";

import { app, BrowserWindow } from "electron";

import { APP_ENTRY_URL } from "./app-protocol.ts";
import { createSecureWebPreferences } from "./web-preferences.ts";

import type { IRestoredState } from "./window-state.ts";

/** Minimum content-area size, frame excluded (MASTERPLAN 4.6). */
export const MIN_WINDOW_WIDTH = 1024;
export const MIN_WINDOW_HEIGHT = 700;

/**
 * Creates the single application window, hidden until its first paint. It is
 * created before anything loads, so the IPC sender guard can already compare
 * frames against it.
 */
export function createMainWindow(
  restored: IRestoredState,
  backgroundColor: string
): BrowserWindow {
  const window = new BrowserWindow({
    width: MIN_WINDOW_WIDTH,
    height: MIN_WINDOW_HEIGHT,
    // The theme's page background, so the first frame never flashes white.
    backgroundColor,
    // The sizes above are the web page's, so the frame (Windows' resize
    // borders, the title bar) never eats into the layout's 1024 × 700.
    useContentSize: true,
    show: false,
    webPreferences: createSecureWebPreferences(
      join(import.meta.dirname, "../preload/index.cjs"),
      app.isPackaged
    ),
  });
  // `minWidth` and `minHeight` limit the outer window on Windows even with
  // `useContentSize`, so the minimum adds the measured frame instead.
  const [outerWidth = 0, outerHeight = 0] = window.getSize();
  const [contentWidth = 0, contentHeight = 0] = window.getContentSize();
  window.setMinimumSize(
    MIN_WINDOW_WIDTH + outerWidth - contentWidth,
    MIN_WINDOW_HEIGHT + outerHeight - contentHeight
  );
  // `useContentSize` leaves out Windows' invisible resize borders, so the
  // first content area can be 16 px short; size it once the frame is known.
  window.setContentSize(MIN_WINDOW_WIDTH, MIN_WINDOW_HEIGHT);
  if (restored.bounds !== undefined) {
    window.setBounds(restored.bounds);
  }
  window.once("ready-to-show", () => {
    if (restored.maximized) {
      window.maximize();
    }
    window.show();
  });
  return window;
}

/**
 * Loads the renderer. In development it comes from the electron-vite dev
 * server; a packaged or built app always loads `app://spendfold/`.
 */
export async function loadMainWindow(
  window: BrowserWindow,
  devServerUrl: string | undefined
): Promise<void> {
  await window.loadURL(devServerUrl ?? APP_ENTRY_URL);
}
