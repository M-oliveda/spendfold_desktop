import fs from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import {
  app,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  nativeTheme,
  powerMonitor,
  screen,
  session,
  shell,
} from "electron";
// CommonJS package: its `autoUpdater` getter creates the platform updater
// on first read, which startUpdater does only when the policy allows.
import electronUpdater from "electron-updater";

import { toRegionalLocale } from "../shared/dates.ts";
import { ipcContract } from "../shared/ipc/contract.ts";
import {
  createAccountHandlers,
  createDataHandlers,
} from "./app/compose-handlers.ts";
import { buildMenuTemplate } from "./app/menu.ts";
import {
  createFileChoosers,
  createMessageBoxes,
} from "./app/native-dialogs.ts";
import { logProcessFailures, quitOnSignals } from "./app/process-events.ts";
import { handleAppProtocol, registerAppScheme } from "./app/protocol.ts";
import { denyAllPermissions, hardenWebContents } from "./app/security.ts";
import { claimSingleInstance, focusWindow } from "./app/single-instance.ts";
import { windowBackground } from "./app/theme.ts";
import { guardUnload } from "./app/unload-guard.ts";
import { restoreWindowState, trackWindowState } from "./app/window-state.ts";
import {
  createMainWindow,
  loadMainWindow,
  MIN_WINDOW_HEIGHT,
  MIN_WINDOW_WIDTH,
} from "./app/window.ts";
import { openDatabase } from "./db/client.ts";
import { readMigrationTags } from "./db/migrations-info.ts";
import { createAppHandlers } from "./features/app/handlers.ts";
import { createAppService } from "./features/app/service.ts";
import { createBackupHandlers } from "./features/backup/handlers.ts";
import { createBackupService } from "./features/backup/service.ts";
import { createFileSwap } from "./features/backup/swap.ts";
import { createClipboardHandlers } from "./features/clipboard/handlers.ts";
import { createClipboardService } from "./features/clipboard/service.ts";
import { createCsvExporter } from "./features/export/service.ts";
import { createLogHandlers } from "./features/log/handlers.ts";
import { createLogService } from "./features/log/service.ts";
import { createPreferencesHandlers } from "./features/preferences/handlers.ts";
import { createPreferencesService } from "./features/preferences/service.ts";
import { readAutoLockMinutes } from "./features/settings/repository.ts";
import { createMainI18n } from "./i18n/index.ts";
import { createEventEmitter } from "./ipc/events.ts";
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
import { resolveDataPaths, resolveMigrationsFolder } from "./lib/paths.ts";
import { currentPlatform } from "./lib/platform.ts";
import { createPreferencesStore } from "./lib/preferences.ts";
import { createPrintJobs } from "./print/print-job.ts";
import { openPrintWindow, printPageUrl } from "./print/print-window.ts";
import { createAutoLock } from "./session/auto-lock.ts";
import { createLoginThrottle } from "./session/login-throttle.ts";
import { lockOnPowerEvents } from "./session/power-events.ts";
import { createSessionStore } from "./session/session-store.ts";
import { updatePolicy } from "./updater/policy.ts";
import { startUpdater } from "./updater/updater.ts";

import type { LockReason } from "../shared/schemas/auth.ts";
import type { UiPreferences } from "../shared/schemas/preferences.ts";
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
  // Set once the session store exists, below.
  let closeSession = (): void => undefined;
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
    // Close the database and wipe the data key before exiting.
    closeSession();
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

  // Theme and language are app-wide (MASTERPLAN 2.4). `themeSource` themes
  // the native menus and dialogs; the page applies the saved theme itself,
  // because on Electron 45.7.0 under Linux the page's `prefers-color-scheme`
  // did not follow it as documented (src/renderer/src/app/theme.ts).
  // https://github.com/electron/electron/blob/v45.2.3/docs/api/native-theme.md
  // A destroyed window's `webContents` throws, so check it first (quitting).
  const events = createEventEmitter(() => {
    const window = mainWindow.current;
    return window === undefined || window.isDestroyed()
      ? undefined
      : window.webContents;
  });
  let installMenu: (current: UiPreferences) => void = () => undefined;
  const preferencesService = createPreferencesService({
    store: preferences,
    preferredLanguages: () => app.getPreferredSystemLanguages(),
    onChange: (next, previous) => {
      nativeTheme.themeSource = next.theme;
      if (next.language !== previous.language) {
        void i18n.changeLanguage(next.language);
      }
      installMenu(next);
      events.emit("preferences:changed", next);
    },
  });
  const initialPreferences = preferencesService.get();
  nativeTheme.themeSource = initialPreferences.theme;
  // Main's menus, dialogs and update prompts (MASTERPLAN 4.9).
  const i18n = createMainI18n(initialPreferences.language);
  const t = (key: string): string => i18n.t(key);

  // Accounts and sessions (MASTERPLAN 4.5). The data key lives only in the
  // session store; locking closes the database and wipes it.
  const files = {
    databaseFile: paths.databaseFile,
    keyringFile: paths.keyringFile,
  };
  const migrationsFolder = resolveMigrationsFolder({
    isPackaged: app.isPackaged,
    resourcesPath: process.resourcesPath,
    appPath: app.getAppPath(),
  });
  // An import a crash interrupted is rolled back before anything opens the
  // database (MASTERPLAN 4.10, ADR 0010).
  const fileSwap = createFileSwap({ dataDir: paths.dataDir });
  if (fileSwap.recover()) {
    logger.warn("an interrupted backup import was rolled back");
  }
  const autoLock = createAutoLock({
    timers: {
      setTimeout: (callback, ms) => setTimeout(callback, ms),
      clearTimeout: (handle) => {
        clearTimeout(handle as NodeJS.Timeout);
      },
    },
    minutes: () => readAutoLockMinutes(sessionStore.db()),
    onIdle: () => {
      sessionStore.lock("idle");
    },
  });
  const onLock = (reason: LockReason): void => {
    autoLock.stop();
    printJobs.cancel();
    backup.discardAll();
    logger.info("session locked", { reason });
    events.emit("session:locked", { reason });
    installMenu(preferencesService.get());
  };
  const sessionStore = createSessionStore({ onLock });
  closeSession = () => {
    sessionStore.close();
  };
  const onSignIn = (): void => {
    autoLock.start();
    logger.info("session started", { userId: sessionStore.user()?.id });
    installMenu(preferencesService.get());
  };
  const throttle = createLoginThrottle(SYSTEM_CLOCK);
  // Electron types each event as its own overload, so adapt the union.
  lockOnPowerEvents(
    {
      on: (event, listener) =>
        event === "suspend"
          ? powerMonitor.on("suspend", listener)
          : powerMonitor.on("lock-screen", listener),
    },
    () => {
      sessionStore.lock("power");
    }
  );

  // CSV exports (MASTERPLAN 4.8) and copies of attachments ask where to
  // save with the native dialog.
  const { choosePath, chooseOpenPath } = createFileChoosers({
    dialogs: () => dialog,
    parent: () => {
      const window = mainWindow.current;
      return window === undefined || window.isDestroyed() ? undefined : window;
    },
    defaultDir: documentsDir(),
    t,
  });
  const exporter = createCsvExporter({ choosePath, t });
  const backup = createBackupService({
    files: { ...files, dataDir: paths.dataDir },
    session: sessionStore,
    throttle,
    clock: SYSTEM_CLOCK,
    appVersion: app.getVersion(),
    migrations: readMigrationTags(migrationsFolder),
    openDatabase: (file, key) => openDatabase({ file, key, migrationsFolder }),
    chooseSavePath: choosePath,
    chooseOpenPath,
    swap: fileSwap,
    onLocked: onLock,
  });
  // Printouts and PDFs (MASTERPLAN 4.8) are laid out in a hidden window.
  const printJobs = createPrintJobs({
    openWindow: () => openPrintWindow(printPageUrl(devServerUrl), logger),
    choosePath,
    write: (path, data) => writeFile(path, data),
    logger,
  });

  // Whether this build checks for updates at all, whatever the switch says.
  const updateBuild = {
    appEnv,
    platform: currentPlatform(),
    isPackaged: app.isPackaged,
    isAppImage: process.env.APPIMAGE !== undefined,
  };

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
      ...createPreferencesHandlers(preferencesService),
      ...createAccountHandlers({
        files,
        migrationsFolder,
        session: sessionStore,
        throttle,
        clock: SYSTEM_CLOCK,
        onSignIn,
        onActivity: () => {
          autoLock.touch();
        },
      }),
      ...createBackupHandlers(backup),
      ...createClipboardHandlers(
        createClipboardService((text) => clipboard.writeText(text))
      ),
      ...createDataHandlers({
        session: sessionStore,
        clock: SYSTEM_CLOCK,
        exporter,
        choosePath,
        printJobs,
        translate: (key, values) => i18n.t(key, { ...values }),
        language: () => preferencesService.get().language,
        regionalLocale: () =>
          toRegionalLocale(
            app.getSystemLocale(),
            preferencesService.get().language
          ),
        settings: {
          preferences,
          updatesInThisBuild:
            updatePolicy({ ...updateBuild, updateCheck: true }).mode !== "off",
          dataFolder: paths.dataDir,
          onAutoLockChanged: () => {
            autoLock.start();
          },
          openDataFolder: async () => {
            // The failure text names the path (the OS user name): not logged.
            if ((await shell.openPath(paths.dataDir)) !== "") {
              logger.warn("could not open the data folder");
            }
          },
        },
      }),
    },
    isTrustedSender: createSenderGuard({
      getMainFrame: () => mainWindow.current?.webContents.mainFrame,
      getPrintFrame: () => printJobs.frame(),
      devOrigin,
    }),
    session: sessionStore,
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
    ),
    windowBackground(nativeTheme.shouldUseDarkColors)
  );
  mainWindow.current = window;
  nativeTheme.on("updated", () => {
    window.setBackgroundColor(
      windowBackground(nativeTheme.shouldUseDarkColors)
    );
  });
  // Electron types each overload apart, so name the window-first ones.
  const messageBoxes = createMessageBoxes(
    {
      showMessageBox: (parent, options) =>
        dialog.showMessageBox(parent, options),
      showMessageBoxSync: (parent, options) =>
        dialog.showMessageBoxSync(parent, options),
    },
    window,
    t
  );
  guardUnload(window.webContents, messageBoxes.confirmLeave);

  // The native menu (MASTERPLAN 4.6), rebuilt when the language or theme
  // changes so its labels and radio items follow.
  installMenu = (current) => {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate(
        buildMenuTemplate({
          platform: currentPlatform(),
          isDevelopment: !app.isPackaged,
          preferences: current,
          role: sessionStore.user()?.role,
          t,
          sendCommand: (command) => {
            events.emit("menu:command", command);
          },
          updatePreferences: (patch) => {
            preferencesService.update(patch);
          },
          openLogsFolder: () => {
            void shell.openPath(paths.logsDir);
          },
          lock: () => {
            sessionStore.lock("manual");
          },
          openExternal: (url) => {
            void shell.openExternal(url);
          },
        })
      )
    );
  };
  installMenu(initialPreferences);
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
  void startUpdater({
    policy: updatePolicy({
      ...updateBuild,
      updateCheck: preferences.get().updateCheck,
    }),
    getUpdater: () => electronUpdater.autoUpdater,
    ask: messageBoxes.ask,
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
