import type { WebPreferences } from "electron";

/**
 * Builds the `webPreferences` of every Spendfold window (MASTERPLAN 4.1,
 * ADR 0005). The renderer is sandboxed and isolated, has no Node.js access
 * and reaches the main process only through the preload's typed API.
 *
 * @param preloadPath - Absolute path to the bundled CommonJS preload script.
 * @param isPackaged - `app.isPackaged`: an installed app cannot open the
 *   developer tools at all (owner decision, Phase 10, defence in depth; the
 *   menu offers them in development only).
 * @returns The locked-down preferences; callers must not override them.
 */
export function createSecureWebPreferences(
  preloadPath: string,
  isPackaged: boolean
): WebPreferences {
  return {
    preload: preloadPath,
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
    experimentalFeatures: false,
    navigateOnDragDrop: false,
    webviewTag: false,
    devTools: !isPackaged,
  };
}
