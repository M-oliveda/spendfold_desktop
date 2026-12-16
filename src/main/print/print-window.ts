import { join } from "node:path";

import { app, BrowserWindow } from "electron";

import { createSecureWebPreferences } from "../app/web-preferences.ts";
import { printOutcome } from "./print-job.ts";

import type { ILogger } from "../lib/logger.ts";
import type { IPrintWindow } from "./print-job.ts";

// Electron glue for the hidden print window (MASTERPLAN 4.8): like the
// main window (window.ts) it needs a real Electron runtime, so the
// end-to-end tests cover it; the logic is in print-job.ts.

/** Where the print page loads from: `app://spendfold/print.html`, or the dev server. */
export function printPageUrl(devServerUrl: string | undefined): string {
  return devServerUrl === undefined
    ? "app://spendfold/print.html"
    : new URL("print.html", devServerUrl).toString();
}

/**
 * Creates the hidden print window with the same locked-down preferences as
 * the main window and the print preload, which exposes only the
 * `printout:*` channels, and starts loading the print page. Never shown.
 */
export function openPrintWindow(url: string, logger: ILogger): IPrintWindow {
  const window = new BrowserWindow({
    show: false,
    width: 1024,
    height: 700,
    webPreferences: createSecureWebPreferences(
      join(import.meta.dirname, "../preload/print.cjs"),
      app.isPackaged
    ),
  });
  window.loadURL(url).catch((error: unknown) => {
    logger.warn("the print page did not load", { error });
  });
  const alive = (): boolean => !window.isDestroyed();
  return {
    frame: () => (alive() ? window.webContents.mainFrame : undefined),
    // https://github.com/electron/electron/blob/v45.2.3/docs/api/web-contents.md
    print: (options) =>
      new Promise((resolve, reject) => {
        window.webContents.print(
          {
            silent: false,
            printBackground: true,
            pageSize: options.pageSize,
            landscape: options.landscape,
          },
          (success, failureReason) => {
            const outcome = printOutcome(success, failureReason);
            if (outcome === undefined) {
              reject(new Error(failureReason));
            } else {
              resolve(outcome);
            }
          }
        );
      }),
    printToPdf: (options) =>
      window.webContents.printToPDF({
        printBackground: true,
        pageSize: options.pageSize,
        landscape: options.landscape,
      }),
    close: () => {
      if (alive()) {
        window.destroy();
      }
    },
  };
}
