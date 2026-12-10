import { join } from "node:path";

import { BrowserWindow } from "electron";

import { APP_ENTRY_URL } from "./app-protocol";
import { createSecureWebPreferences } from "./web-preferences";

/** Minimum content-area size, frame excluded (MASTERPLAN 4.6). */
export const MIN_WINDOW_WIDTH = 1024;
export const MIN_WINDOW_HEIGHT = 700;

/**
 * Creates the single application window. In development the renderer comes
 * from the electron-vite dev server; a packaged or built app always loads
 * `app://spendfold/`.
 */
export async function createMainWindow(
  devServerUrl: string | undefined
): Promise<BrowserWindow> {
  const window = new BrowserWindow({
    width: MIN_WINDOW_WIDTH,
    height: MIN_WINDOW_HEIGHT,
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: MIN_WINDOW_HEIGHT,
    // The sizes above are the web page's, so the frame (Windows' resize
    // borders, the title bar) never eats into the layout's 1024 × 700.
    useContentSize: true,
    show: false,
    webPreferences: createSecureWebPreferences(
      join(import.meta.dirname, "../preload/index.cjs")
    ),
  });
  window.once("ready-to-show", () => {
    window.show();
  });
  await window.loadURL(devServerUrl ?? APP_ENTRY_URL);
  return window;
}
