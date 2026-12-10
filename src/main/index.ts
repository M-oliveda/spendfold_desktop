import { join } from "node:path";

import { app } from "electron";

import { handleAppProtocol, registerAppScheme } from "./app/protocol.ts";
import { createMainWindow } from "./app/window.ts";

// Bootstrap only (MASTERPLAN section 5): logic lives in tested modules.
registerAppScheme();

// The dev server URL is honoured only in an unpackaged app, so a packaged
// build can never be pointed at another origin through the environment.
const devServerUrl = app.isPackaged
  ? undefined
  : process.env.ELECTRON_RENDERER_URL;

app.on("window-all-closed", () => {
  app.quit();
});

async function start(): Promise<void> {
  await app.whenReady();
  handleAppProtocol(join(import.meta.dirname, "../renderer"));
  await createMainWindow(devServerUrl);
}

// No top-level await: the module must finish loading before `ready` fires
// (Playwright's Electron loader, for one, holds `ready` until it does).
start().catch((error: unknown) => {
  console.error(error);
  app.exit(1);
});
