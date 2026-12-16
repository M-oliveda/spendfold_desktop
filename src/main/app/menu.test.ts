import { describe, expect, it, vi } from "vitest";

import { buildMenuTemplate, MENU_IDS } from "./menu.ts";
import { EXTERNAL_URL_PREFIX } from "./security.ts";

import type { IMenuOptions } from "./menu.ts";
import type { MenuItemConstructorOptions } from "electron";

function options(overrides: Partial<IMenuOptions> = {}): IMenuOptions {
  return {
    platform: "linux",
    isDevelopment: false,
    preferences: { theme: "dark", language: "es", sidebarCollapsed: false },
    role: "EDITOR",
    t: (key) => `[${key}]`,
    sendCommand: vi.fn(),
    updatePreferences: vi.fn(),
    openLogsFolder: vi.fn(),
    openExternal: vi.fn(),
    lock: vi.fn(),
    ...overrides,
  };
}

/** Every item in the template, depth first. */
function flatten(
  items: readonly MenuItemConstructorOptions[]
): MenuItemConstructorOptions[] {
  return items.flatMap((item) => [
    item,
    ...(Array.isArray(item.submenu) ? flatten(item.submenu) : []),
  ]);
}

function byId(
  template: readonly MenuItemConstructorOptions[],
  id: string
): MenuItemConstructorOptions {
  const item = flatten(template).find((candidate) => candidate.id === id);
  if (item === undefined) {
    throw new Error(`No menu item ${id}`);
  }
  return item;
}

function click(item: MenuItemConstructorOptions): void {
  // The handlers ignore Electron's arguments.
  (item.click as () => void)();
}

describe("buildMenuTemplate", () => {
  it("has File, Edit, View, Go, Window and Help on Windows and Linux", () => {
    const template = buildMenuTemplate(options());
    expect(template.map((item) => item.label)).toStrictEqual([
      "[app:menu.file]",
      "[app:menu.edit]",
      "[app:menu.view]",
      "[app:menu.go]",
      "[app:menu.window]",
      "[app:menu.help]",
    ]);
    expect(flatten(template).some((item) => item.role === "quit")).toBe(true);
    expect(flatten(template).some((item) => item.role === "hide")).toBe(false);
  });

  it("adds the app menu on macOS and moves About into it", () => {
    const template = buildMenuTemplate(options({ platform: "darwin" }));
    const [appMenu, fileMenu] = template;
    expect(appMenu?.label).toBe("[common:appName]");
    const appItems = appMenu?.submenu as MenuItemConstructorOptions[];
    expect(appItems[0]?.id).toBe(MENU_IDS.go("about"));
    expect(appItems.map((item) => item.role)).toContain("quit");
    expect(
      (fileMenu?.submenu as MenuItemConstructorOptions[]).at(-1)?.role
    ).toBe("close");
    const help = template.at(-1)?.submenu as MenuItemConstructorOptions[];
    expect(help.some((item) => item.id === MENU_IDS.go("about"))).toBe(false);
  });

  it("translates every labelled item", () => {
    for (const item of flatten(buildMenuTemplate(options()))) {
      if (item.type !== "separator") {
        expect(item.label).toMatch(/^\[(app|common):/u);
      }
    }
  });

  it("keeps copy and paste working through the Edit roles", () => {
    const roles = flatten(buildMenuTemplate(options())).map(
      (item) => item.role
    );
    expect(roles).toEqual(
      expect.arrayContaining(["undo", "redo", "cut", "copy", "paste"])
    );
  });

  it("sends the palette and sidebar commands with their shortcuts", () => {
    const opts = options();
    const template = buildMenuTemplate(opts);
    const palette = byId(template, MENU_IDS.commandPalette);
    const sidebar = byId(template, MENU_IDS.toggleSidebar);
    expect(palette.accelerator).toBe("CmdOrCtrl+K");
    expect(sidebar.accelerator).toBe("CmdOrCtrl+B");
    click(palette);
    click(sidebar);
    expect(opts.sendCommand).toHaveBeenNthCalledWith(1, {
      command: "openCommandPalette",
    });
    expect(opts.sendCommand).toHaveBeenNthCalledWith(2, {
      command: "toggleSidebar",
    });
  });

  it("checks the current theme and language and saves a new one", () => {
    const opts = options();
    const template = buildMenuTemplate(opts);
    expect(byId(template, MENU_IDS.theme("dark")).checked).toBe(true);
    expect(byId(template, MENU_IDS.theme("light")).checked).toBe(false);
    expect(byId(template, MENU_IDS.language("es")).checked).toBe(true);
    expect(byId(template, MENU_IDS.language("en")).checked).toBe(false);
    click(byId(template, MENU_IDS.theme("light")));
    click(byId(template, MENU_IDS.language("pt")));
    expect(opts.updatePreferences).toHaveBeenNthCalledWith(1, {
      theme: "light",
    });
    expect(opts.updatePreferences).toHaveBeenNthCalledWith(2, {
      language: "pt",
    });
  });

  it("navigates to the main screens from Go and to About from Help", () => {
    const opts = options();
    const template = buildMenuTemplate(opts);
    click(byId(template, MENU_IDS.go("dashboard")));
    click(byId(template, MENU_IDS.go("about")));
    expect(opts.sendCommand).toHaveBeenNthCalledWith(1, {
      command: "navigate",
      route: "dashboard",
    });
    expect(opts.sendCommand).toHaveBeenNthCalledWith(2, {
      command: "navigate",
      route: "about",
    });
    const go = template.find((item) => item.label === "[app:menu.go]");
    const goItems = go?.submenu as MenuItemConstructorOptions[];
    expect(goItems.map((item) => item.id)).toStrictEqual([
      MENU_IDS.go("dashboard"),
      MENU_IDS.go("expenses"),
      MENU_IDS.go("families"),
      MENU_IDS.go("classes"),
      MENU_IDS.go("reports"),
    ]);
  });

  it("lists the screens the role may open, disabled while locked", () => {
    function goItems(role: IMenuOptions["role"]): MenuItemConstructorOptions[] {
      const go = buildMenuTemplate(options({ role })).find(
        (item) => item.label === "[app:menu.go]"
      );
      return go?.submenu as MenuItemConstructorOptions[];
    }
    expect(goItems("ADMIN").map((item) => item.id)).toStrictEqual([
      MENU_IDS.go("dashboard"),
      MENU_IDS.go("expenses"),
      MENU_IDS.go("families"),
      MENU_IDS.go("classes"),
      MENU_IDS.go("reports"),
      MENU_IDS.go("users"),
      MENU_IDS.go("audit"),
    ]);
    expect(goItems("ADMIN").every((item) => item.enabled)).toBe(true);
    expect(goItems(undefined).every((item) => item.enabled === false)).toBe(
      true
    );
  });

  it.each([
    // The app menu on macOS, File elsewhere: the first menu on both.
    ["darwin", 0],
    ["linux", 0],
  ] as const)(
    "opens Settings with Ctrl/Cmd+comma on %s (menu %i)",
    (platform, menuIndex) => {
      const opts = options({ platform });
      const template = buildMenuTemplate(opts);
      const menu = template[menuIndex]?.submenu as MenuItemConstructorOptions[];
      const item = byId(menu, MENU_IDS.go("settings"));
      expect(item).toMatchObject({
        label: "[app:menu.settings]",
        accelerator: "CmdOrCtrl+,",
        enabled: true,
      });
      click(item);
      expect(opts.sendCommand).toHaveBeenCalledWith({
        command: "navigate",
        route: "settings",
      });
      expect(
        byId(
          buildMenuTemplate(options({ platform, role: undefined })),
          item.id ?? ""
        ).enabled
      ).toBe(false);
    }
  );

  it("starts a new expense from File with Ctrl/Cmd+N, for editors only", () => {
    const opts = options();
    const item = byId(buildMenuTemplate(opts), MENU_IDS.newExpense);
    expect(item).toMatchObject({
      label: "[app:menu.newExpense]",
      accelerator: "CmdOrCtrl+N",
      enabled: true,
    });
    click(item);
    expect(opts.sendCommand).toHaveBeenCalledWith({ command: "newExpense" });
    const enabled = (role: IMenuOptions["role"]): boolean | undefined =>
      byId(buildMenuTemplate(options({ role })), MENU_IDS.newExpense).enabled;
    expect(enabled("ADMIN")).toBe(true);
    expect(enabled("VIEWER")).toBe(false);
    expect(enabled(undefined)).toBe(false);
  });

  it("prints from File with Ctrl/Cmd+P, for every role while signed in", () => {
    const opts = options({ role: "VIEWER" });
    const item = byId(buildMenuTemplate(opts), MENU_IDS.print);
    expect(item).toMatchObject({
      label: "[app:menu.print]",
      accelerator: "CmdOrCtrl+P",
      enabled: true,
    });
    click(item);
    expect(opts.sendCommand).toHaveBeenCalledWith({ command: "print" });
    expect(
      byId(buildMenuTemplate(options({ role: undefined })), MENU_IDS.print)
        .enabled
    ).toBe(false);
  });

  it("locks from File with Ctrl/Cmd+L, only while signed in", () => {
    const opts = options();
    const lock = byId(buildMenuTemplate(opts), MENU_IDS.lock);
    expect(lock).toMatchObject({
      accelerator: "CmdOrCtrl+L",
      enabled: true,
      label: "[app:menu.lock]",
    });
    click(lock);
    expect(opts.lock).toHaveBeenCalledOnce();
    expect(
      byId(buildMenuTemplate(options({ role: undefined })), MENU_IDS.lock)
        .enabled
    ).toBe(false);
  });

  it.each([
    ["darwin", "Cmd+?"],
    ["win32", "F1"],
    ["linux", "F1"],
  ] as const)(
    "opens the help center with the help key of %s (%s), even while locked",
    (platform, accelerator) => {
      const opts = options({ platform, role: undefined });
      const template = buildMenuTemplate(opts);
      const help = template.at(-1)?.submenu as MenuItemConstructorOptions[];
      const item = help[0];
      expect(item).toMatchObject({
        id: MENU_IDS.help,
        label: "[app:menu.helpCenter]",
        accelerator,
      });
      expect(item?.enabled).toBeUndefined();
      click(byId(template, MENU_IDS.help));
      expect(opts.sendCommand).toHaveBeenCalledWith({ command: "openHelp" });
    }
  );

  it("opens the logs folder and the GitHub repository from Help", () => {
    const opts = options();
    const template = buildMenuTemplate(opts);
    click(byId(template, MENU_IDS.openLogs));
    expect(opts.openLogsFolder).toHaveBeenCalledOnce();
    const help = template.at(-1)?.submenu as MenuItemConstructorOptions[];
    const github = help.find((item) => item.label === "[app:menu.github]");
    if (github === undefined) {
      throw new Error("No GitHub item");
    }
    click(github);
    expect(opts.openExternal).toHaveBeenCalledWith(EXTERNAL_URL_PREFIX);
  });

  it("adds Reload and the developer tools only in development", () => {
    const hasDevTools = (isDevelopment: boolean): boolean =>
      flatten(buildMenuTemplate(options({ isDevelopment }))).some(
        (item) => item.role === "toggleDevTools"
      );
    expect(hasDevTools(false)).toBe(false);
    expect(hasDevTools(true)).toBe(true);
  });
});
