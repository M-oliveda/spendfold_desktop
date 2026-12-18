import { SUPPORTED_LANGUAGES } from "../../shared/i18n/config.ts";
import { navLabelKey, visibleRoutes } from "../../shared/navigation.ts";
import { hasRole } from "../../shared/roles.ts";
import { THEMES } from "../../shared/schemas/preferences.ts";
import { acceleratorFor } from "../../shared/shortcuts.ts";
import { EXTERNAL_URL_PREFIX } from "./security.ts";

import type { Role } from "../../shared/roles.ts";
import type { MenuCommand } from "../../shared/schemas/menu.ts";
import type {
  PreferencesUpdate,
  UiPreferences,
} from "../../shared/schemas/preferences.ts";
import type { Platform } from "../features/app/service.ts";
import type { MenuItemConstructorOptions } from "electron";

/** Translates a key of the `common` or `app` namespace (`ns:key`). */
export type MenuTranslate = (key: string) => string;

/** What {@link buildMenuTemplate} needs; every action is injected. */
export interface IMenuOptions {
  readonly platform: Platform;
  /** Adds Reload and the developer tools (never in a packaged build). */
  readonly isDevelopment: boolean;
  readonly preferences: UiPreferences;
  /** The signed-in account's role; `undefined` while locked. */
  readonly role: Role | undefined;
  readonly t: MenuTranslate;
  /** Sends `menu:command` to the window. */
  readonly sendCommand: (command: MenuCommand) => void;
  /** Saves and applies a preference, like `preferences:update`. */
  readonly updatePreferences: (patch: PreferencesUpdate) => void;
  readonly openLogsFolder: () => void;
  /** Locks the session, like `auth:lock`. */
  readonly lock: () => void;
  readonly openExternal: (url: string) => void;
}

/** Menu item ids that end-to-end tests click (`getMenuItemById`). */
export const MENU_IDS = {
  newExpense: "new-expense",
  print: "print",
  lock: "lock",
  commandPalette: "command-palette",
  toggleSidebar: "toggle-sidebar",
  theme: (theme: string) => `theme-${theme}`,
  language: (language: string) => `language-${language}`,
  go: (route: string) => `go-${route}`,
  openLogs: "open-logs",
  help: "help",
} as const;

function separator(): MenuItemConstructorOptions {
  return { type: "separator" };
}

function viewMenu(options: IMenuOptions): MenuItemConstructorOptions {
  const { t, preferences } = options;
  const developer: MenuItemConstructorOptions[] = options.isDevelopment
    ? [
        separator(),
        { role: "reload", label: t("app:menu.reload") },
        { role: "toggleDevTools", label: t("app:menu.toggleDevTools") },
      ]
    : [];
  return {
    label: t("app:menu.view"),
    submenu: [
      {
        id: MENU_IDS.commandPalette,
        label: t("app:menu.commandPalette"),
        accelerator: acceleratorFor("commandPalette", options.platform),
        click: () => {
          options.sendCommand({ command: "openCommandPalette" });
        },
      },
      {
        id: MENU_IDS.toggleSidebar,
        label: t("app:menu.toggleSidebar"),
        accelerator: acceleratorFor("toggleSidebar", options.platform),
        click: () => {
          options.sendCommand({ command: "toggleSidebar" });
        },
      },
      separator(),
      {
        label: t("common:theme.label"),
        submenu: THEMES.map((theme) => ({
          id: MENU_IDS.theme(theme),
          label: t(`common:theme.${theme}`),
          type: "radio",
          checked: preferences.theme === theme,
          click: () => {
            options.updatePreferences({ theme });
          },
        })),
      },
      {
        label: t("common:language.label"),
        submenu: SUPPORTED_LANGUAGES.map((language) => ({
          id: MENU_IDS.language(language),
          label: t(`common:language.${language}`),
          type: "radio",
          checked: preferences.language === language,
          click: () => {
            options.updatePreferences({ language });
          },
        })),
      },
      separator(),
      { role: "resetZoom", label: t("app:menu.resetZoom") },
      { role: "zoomIn", label: t("app:menu.zoomIn") },
      { role: "zoomOut", label: t("app:menu.zoomOut") },
      separator(),
      { role: "togglefullscreen", label: t("app:menu.fullScreen") },
      ...developer,
    ],
  };
}

/**
 * The screens the signed-in account may open (MASTERPLAN 4.5). While locked
 * the items stay visible but disabled, so the menu bar keeps its shape.
 */
function goMenu(options: IMenuOptions): MenuItemConstructorOptions {
  return {
    label: options.t("app:menu.go"),
    submenu: visibleRoutes(options.role ?? "ADMIN")
      .filter((route) => route.group === "main" || route.group === "admin")
      .map((route) => ({
        id: MENU_IDS.go(route.id),
        label: options.t(`common:${navLabelKey(route.id)}`),
        enabled: options.role !== undefined,
        click: () => {
          options.sendCommand({ command: "navigate", route: route.id });
        },
      })),
  };
}

function aboutItem(options: IMenuOptions): MenuItemConstructorOptions {
  return {
    id: MENU_IDS.go("about"),
    label: options.t("app:menu.about"),
    click: () => {
      options.sendCommand({ command: "navigate", route: "about" });
    },
  };
}

/** Settings… (`CmdOrCtrl+,`): the app menu on macOS, File elsewhere. */
function settingsItem(options: IMenuOptions): MenuItemConstructorOptions {
  return {
    id: MENU_IDS.go("settings"),
    label: options.t("app:menu.settings"),
    accelerator: acceleratorFor("settings", options.platform),
    enabled: options.role !== undefined,
    click: () => {
      options.sendCommand({ command: "navigate", route: "settings" });
    },
  };
}

function helpMenu(options: IMenuOptions): MenuItemConstructorOptions {
  const about: MenuItemConstructorOptions[] =
    options.platform === "darwin" ? [] : [separator(), aboutItem(options)];
  return {
    role: "help",
    label: options.t("app:menu.help"),
    submenu: [
      {
        id: MENU_IDS.help,
        label: options.t("app:menu.helpCenter"),
        accelerator: acceleratorFor("help", options.platform),
        // Also while locked: the page opens the help that needs no account.
        click: () => {
          options.sendCommand({ command: "openHelp" });
        },
      },
      separator(),
      {
        id: MENU_IDS.openLogs,
        label: options.t("app:menu.openLogs"),
        click: options.openLogsFolder,
      },
      {
        label: options.t("app:menu.github"),
        click: () => {
          options.openExternal(EXTERNAL_URL_PREFIX);
        },
      },
      ...about,
    ],
  };
}

/**
 * Builds the native application menu (MASTERPLAN 4.6): the same commands
 * as the shell, with translated labels. The menu owns the keyboard
 * shortcuts, and its clicks reach the page as `menu:command`, so each
 * shortcut has exactly one handler. macOS gets its app menu (About, Hide,
 * Quit) and needs the Edit roles for copy and paste to work at all.
 */
export function buildMenuTemplate(
  options: IMenuOptions
): MenuItemConstructorOptions[] {
  const { t: translate, platform } = options;
  const appName = translate("common:appName");
  const isMac = platform === "darwin";

  const appMenu: MenuItemConstructorOptions[] = isMac
    ? [
        {
          label: appName,
          submenu: [
            aboutItem(options),
            separator(),
            settingsItem(options),
            separator(),
            { role: "services", label: translate("app:menu.services") },
            separator(),
            { role: "hide", label: translate("app:menu.hide") },
            { role: "hideOthers", label: translate("app:menu.hideOthers") },
            { role: "unhide", label: translate("app:menu.showAll") },
            separator(),
            { role: "quit", label: translate("app:menu.quit") },
          ],
        },
      ]
    : [];

  const fileMenu: MenuItemConstructorOptions = {
    label: translate("app:menu.file"),
    submenu: [
      {
        id: MENU_IDS.newExpense,
        label: translate("app:menu.newExpense"),
        accelerator: acceleratorFor("newExpense", platform),
        // Editors and admins only (MASTERPLAN 4.5); disabled while locked.
        enabled: options.role !== undefined && hasRole(options.role, "EDITOR"),
        click: () => {
          options.sendCommand({ command: "newExpense" });
        },
      },
      {
        id: MENU_IDS.print,
        label: translate("app:menu.print"),
        accelerator: acceleratorFor("print", platform),
        // Every role prints; the screen shown says when it has nothing to.
        enabled: options.role !== undefined,
        click: () => {
          options.sendCommand({ command: "print" });
        },
      },
      ...(isMac ? [] : [separator(), settingsItem(options)]),
      separator(),
      {
        id: MENU_IDS.lock,
        label: translate("app:menu.lock"),
        accelerator: acceleratorFor("lock", platform),
        enabled: options.role !== undefined,
        click: options.lock,
      },
      separator(),
      isMac
        ? { role: "close", label: translate("app:menu.closeWindow") }
        : { role: "quit", label: translate("app:menu.quit") },
    ],
  };

  const editMenu: MenuItemConstructorOptions = {
    label: translate("app:menu.edit"),
    submenu: [
      { role: "undo", label: translate("app:menu.undo") },
      { role: "redo", label: translate("app:menu.redo") },
      separator(),
      { role: "cut", label: translate("app:menu.cut") },
      { role: "copy", label: translate("app:menu.copy") },
      { role: "paste", label: translate("app:menu.paste") },
      { role: "selectAll", label: translate("app:menu.selectAll") },
    ],
  };

  return [
    ...appMenu,
    fileMenu,
    editMenu,
    viewMenu(options),
    goMenu(options),
    { role: "windowMenu", label: translate("app:menu.window") },
    helpMenu(options),
  ];
}
