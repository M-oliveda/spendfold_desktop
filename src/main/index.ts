import fs from "node:fs";
import { join } from "node:path";

import { app, ipcMain } from "electron";

import { ipcContract } from "../shared/ipc/contract.ts";
import { PLATFORMS } from "../shared/schemas/app.ts";
import { handleAppProtocol, registerAppScheme } from "./app/protocol.ts";
import { createMainWindow, loadMainWindow } from "./app/window.ts";
import { createAppHandlers } from "./features/app/handlers.ts";
import { createAppService } from "./features/app/service.ts";
import { createLogHandlers } from "./features/log/handlers.ts";
import { createLogService } from "./features/log/service.ts";
import { createIpcRouter } from "./ipc/router.ts";
import { createSenderGuard, devOriginOf } from "./ipc/sender-guard.ts";
import { parseAppEnv } from "./lib/app-env.ts";
import { SYSTEM_CLOCK } from "./lib/clock.ts";
import {
  createFileTransport,
  createLogger,
  resolveLogLevel,
} from "./lib/logger.ts";
import { resolveDataPaths } from "./lib/paths.ts";
import { createPreferencesStore } from "./lib/preferences.ts";
import { LOCKED_SESSION } from "./session/session-reader.ts";

import type { Platform } from "./features/app/service.ts";
import type { BrowserWindow } from "electron";

// Bootstrap only (MASTERPLAN section 5): logic lives in tested modules.
registerAppScheme();

const appEnv = parseAppEnv(__APP_ENV__);

// The dev server URL is honoured only in an unpackaged app, so a packaged
// build can never be pointed at another origin through the environment.
const devServerUrl = app.isPackaged
  ? undefined
  : process.env.ELECTRON_RENDERER_URL;

function documentsDir(): string | undefined {
  try {
    const dir = app.getPath("documents");
    return fs.existsSync(dir) ? dir : undefined;
  } catch {
    return undefined;
  }
}

function currentPlatform(): Platform {
  const platform = PLATFORMS.find((name) => name === process.platform);
  if (platform === undefined) {
    throw new Error(`Unsupported platform: ${process.platform}`);
  }
  return platform;
}

app.on("window-all-closed", () => {
  app.quit();
});

async function start(): Promise<void> {
  await app.whenReady();

  const paths = resolveDataPaths({
    appEnv,
    dataDirOverride: process.env.SPENDFOLD_DATA_DIR,
    documentsDir: documentsDir(),
    userDataDir: app.getPath("userData"),
  });
  fs.mkdirSync(paths.logsDir, { recursive: true });
  const { logger, close: closeLogger } = createLogger({
    level: resolveLogLevel(process.env.LOG_LEVEL, appEnv),
    appEnv,
    version: app.getVersion(),
    transports: [createFileTransport(paths.logsDir)],
  });
  // Paths are not logged: they contain the OS user name.
  logger.info("app starting", { dataDirSource: paths.source });

  // Flush the log files before the process exits. A second `app.quit()`
  // after `preventDefault()` here is ignored (observed on Electron 45), so
  // the process ends with `app.exit()`: quitting has already run its events.
  app.once("will-quit", (event) => {
    event.preventDefault();
    void closeLogger().finally(() => {
      app.exit();
    });
  });

  const preferences = createPreferencesStore({
    file: paths.preferencesFile,
    fs,
    logger,
  });

  // The router is registered before the window exists (the page calls it as
  // soon as it loads), so the guard reads the window through this ref.
  const mainWindow: { current?: BrowserWindow } = {};
  createIpcRouter({
    ipcMain,
    contract: ipcContract,
    handlers: {
      ...createAppHandlers(
        createAppService({
          version: app.getVersion(),
          appEnv,
          platform: currentPlatform(),
          savedLanguage: () => preferences.get().language,
          preferredLanguages: () => app.getPreferredSystemLanguages(),
          regionalLocale: () => app.getSystemLocale(),
        })
      ),
      ...createLogHandlers(createLogService({ logger, clock: SYSTEM_CLOCK })),
    },
    isTrustedSender: createSenderGuard({
      getMainFrame: () => mainWindow.current?.webContents.mainFrame,
      devOrigin: devOriginOf(devServerUrl),
    }),
    session: LOCKED_SESSION,
    logger,
    clock: SYSTEM_CLOCK,
    validateOutput: !app.isPackaged || appEnv !== "production",
  });

  handleAppProtocol(join(import.meta.dirname, "../renderer"));
  mainWindow.current = createMainWindow();
  await loadMainWindow(mainWindow.current, devServerUrl);
}

// No top-level await: the module must finish loading before `ready` fires
// (Playwright's Electron loader, for one, holds `ready` until it does).
start().catch((error: unknown) => {
  console.error(error);
  app.exit(1);
});
