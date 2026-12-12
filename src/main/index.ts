import fs from "node:fs";
import { join } from "node:path";

import { app, dialog, ipcMain, screen, session, shell } from "electron";
// CommonJS package: its `autoUpdater` getter creates the platform updater
// on first read, which startUpdater does only when the policy allows.
import electronUpdater from "electron-updater";

import { resolveLanguage } from "../shared/i18n/config.ts";
import { ipcContract } from "../shared/ipc/contract.ts";
import { PLATFORMS } from "../shared/schemas/app.ts";
import { logProcessFailures, quitOnSignals } from "./app/process-events.ts";
import { handleAppProtocol, registerAppScheme } from "./app/protocol.ts";
import { denyAllPermissions, hardenWebContents } from "./app/security.ts";
import { claimSingleInstance, focusWindow } from "./app/single-instance.ts";
import { restoreWindowState, trackWindowState } from "./app/window-state.ts";
import {
  createMainWindow,
  loadMainWindow,
  MIN_WINDOW_HEIGHT,
  MIN_WINDOW_WIDTH,
} from "./app/window.ts";
import { createAppHandlers } from "./features/app/handlers.ts";
import { createAppService } from "./features/app/service.ts";
import { createLogHandlers } from "./features/log/handlers.ts";
import { createLogService } from "./features/log/service.ts";
import { createMainI18n } from "./i18n/index.ts";
import { createIpcRouter } from "./ipc/router.ts";
import {
  APP_ORIGIN,
  createSenderGuard,
  devOriginOf,
} from "./ipc/sender-guard.ts";
import { parseAppEnv } from "./lib/app-env.ts";
import { SYSTEM_CLOCK } from "./lib/clock.ts";
import {
  createFileTransport,
  createLogger,
  resolveLogLevel,
} from "./lib/logger.ts";
import { checkNativeModules } from "./lib/native-check.ts";
import { resolveDataPaths } from "./lib/paths.ts";
import { createPreferencesStore } from "./lib/preferences.ts";
import { LOCKED_SESSION } from "./session/session-reader.ts";
import { updatePolicy } from "./updater/policy.ts";
import { startUpdater } from "./updater/updater.ts";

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
const devOrigin = devOriginOf(devServerUrl);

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

const paths = resolveDataPaths({
  appEnv,
  dataDirOverride: process.env.SPENDFOLD_DATA_DIR,
  documentsDir: documentsDir(),
  userDataDir: app.getPath("userData"),
});

// With SPENDFOLD_DATA_DIR (development and tests), Electron's own profile
// moves into that folder too, so the single-instance lock below means "one
// instance per data folder", and a test never shares a lock or cache with a
// running dev app.
if (paths.source === "env") {
  app.setPath("userData", join(paths.dataDir, "electron-profile"));
}

// The database must have one writer (MASTERPLAN 4.1). Electron keys this
// lock on the userData folder set above.
const mainWindow: { current?: BrowserWindow } = {};
const isFirstInstance = claimSingleInstance(app, () => {
  focusWindow(mainWindow.current);
});

app.on("window-all-closed", () => {
  app.quit();
});

async function start(): Promise<void> {
  await app.whenReady();

  fs.mkdirSync(paths.logsDir, { recursive: true });
  const { logger, close: closeLogger } = createLogger({
    level: resolveLogLevel(process.env.LOG_LEVEL, appEnv),
    appEnv,
    version: app.getVersion(),
    transports: [createFileTransport(paths.logsDir)],
  });
  logProcessFailures(process, app, logger);
  quitOnSignals(
    process,
    () => {
      app.quit();
    },
    logger
  );
  // Paths are not logged: they contain the OS user name.
  logger.info("app starting", { dataDirSource: paths.source });
  // Throws when a native module does not load: the app cannot work without
  // them, and start() then exits with an error. The packaged smoke test
  // looks for this line (MASTERPLAN 7).
  logger.info("native modules loaded", { ...checkNativeModules() });

  // Flush the log files before the process exits. A second `app.quit()`
  // after `preventDefault()` here is ignored (observed on Electron 45), so
  // the process ends with `app.exit()`: quitting has already run its events.
  app.once("will-quit", (event) => {
    event.preventDefault();
    // The packaged smoke test checks for this line (MASTERPLAN 7).
    logger.info("app stopped");
    void closeLogger().finally(() => {
      app.exit();
    });
  });

  // Section 4.1: deny every permission, lock navigation and popups in every
  // WebContents, before anything loads.
  denyAllPermissions(session.defaultSession, logger);
  const trustedOrigins = new Set([APP_ORIGIN]);
  if (devOrigin !== undefined) {
    trustedOrigins.add(devOrigin);
  }
  app.on("web-contents-created", (_event, contents) => {
    hardenWebContents(contents, {
      trustedOrigins,
      openExternal: (url) => shell.openExternal(url),
      logger,
    });
  });

  const preferences = createPreferencesStore({
    file: paths.preferencesFile,
    fs,
    logger,
  });

  // The router is registered before the window exists (the page calls it as
  // soon as it loads), so the guard reads the window through its ref.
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
      devOrigin,
    }),
    session: LOCKED_SESSION,
    logger,
    clock: SYSTEM_CLOCK,
    validateOutput: !app.isPackaged || appEnv !== "production",
  });

  handleAppProtocol(join(import.meta.dirname, "../renderer"));
  const window = createMainWindow(
    restoreWindowState(
      preferences.get().window,
      screen.getAllDisplays().map((display) => display.workArea),
      { width: MIN_WINDOW_WIDTH, height: MIN_WINDOW_HEIGHT }
    )
  );
  mainWindow.current = window;
  trackWindowState(window, (state) => {
    try {
      preferences.update({ window: state });
    } catch (error) {
      logger.warn("could not save the window state", { error });
    }
  });
  await loadMainWindow(window, devServerUrl);
  logger.info("window loaded");

  // The only network call the app makes (D25, MASTERPLAN 4.12), once per
  // start, in the background. The policy and prompts live in updater/.
  const i18n = createMainI18n(
    preferences.get().language ??
      resolveLanguage(app.getPreferredSystemLanguages())
  );
  void startUpdater({
    policy: updatePolicy({
      appEnv,
      platform: currentPlatform(),
      isPackaged: app.isPackaged,
      isAppImage: process.env.APPIMAGE !== undefined,
      updateCheck: preferences.get().updateCheck,
    }),
    getUpdater: () => electronUpdater.autoUpdater,
    ask: async (prompt) => {
      const { response } = await dialog.showMessageBox(window, {
        type: "info",
        message: prompt.message,
        detail: prompt.detail,
        buttons: [...prompt.buttons],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      });
      return response;
    },
    openExternal: (url) => shell.openExternal(url),
    t: (key, values) => i18n.t(key, { ns: "app", ...values }),
    logger,
  });
}

// No top-level await: the module must finish loading before `ready` fires
// (Playwright's Electron loader, for one, holds `ready` until it does).
if (isFirstInstance) {
  start().catch((error: unknown) => {
    console.error(error);
    app.exit(1);
  });
}
