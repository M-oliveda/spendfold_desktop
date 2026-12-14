import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { E2E_ADMIN } from "./fixtures/accounts.ts";
import { expect, launchApp, test } from "./fixtures/electron-app.ts";
import {
  clickMenuItem,
  menuItemLabel,
  waitForShell,
} from "./fixtures/shell.ts";

// MASTERPLAN 4.6 and Phase 4: the layout shell, the native menu, theme and
// language switching, and the unsaved-changes guard.
test.describe("app shell", () => {
  test("opens the dashboard and navigates from the sidebar", async ({
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await expect(
      appWindow.getByRole("heading", { name: "Dashboard" })
    ).toBeVisible();

    await appWindow.getByRole("link", { name: "About" }).click();
    await expect(
      appWindow.getByRole("heading", { name: "Spendfold" })
    ).toBeVisible();
    await expect(
      appWindow
        .getByRole("navigation", { name: "Breadcrumb" })
        .getByText("About")
    ).toHaveAttribute("aria-current", "page");
  });

  test("runs the native menu's commands in the page", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);

    await clickMenuItem(electronApp, "command-palette");
    const palette = appWindow.getByRole("dialog", { name: "Command palette" });
    await expect(palette).toBeVisible();
    await appWindow.keyboard.type("about");
    await appWindow.keyboard.press("Enter");
    await expect(palette).toBeHidden();
    await expect(
      appWindow.getByRole("heading", { name: "Spendfold" })
    ).toBeVisible();

    await clickMenuItem(electronApp, "go-dashboard");
    await expect(
      appWindow.getByRole("heading", { name: "Dashboard" })
    ).toBeVisible();

    const sidebar = appWindow.locator('[data-slot="sidebar"]');
    await clickMenuItem(electronApp, "toggle-sidebar");
    await expect(sidebar).toHaveAttribute("data-state", "collapsed");
    await clickMenuItem(electronApp, "toggle-sidebar");
    await expect(sidebar).toHaveAttribute("data-state", "expanded");
  });

  test("switches the theme everywhere and saves it", async ({
    electronApp,
    appWindow,
    dataDir,
  }) => {
    await waitForShell(appWindow);
    const html = appWindow.locator("html");

    await clickMenuItem(electronApp, "theme-dark");
    await expect(html).toHaveClass(/\bdark\b/u);
    expect(
      await electronApp.evaluate(({ nativeTheme }) => nativeTheme.themeSource)
    ).toBe("dark");

    // From the header menu, the other way.
    await appWindow.getByRole("button", { name: "Theme and language" }).click();
    await appWindow.getByRole("menuitemradio", { name: "Light" }).click();
    await expect(html).not.toHaveClass(/\bdark\b/u);
    expect(
      await electronApp.evaluate(({ nativeTheme }) => nativeTheme.themeSource)
    ).toBe("light");

    const saved = JSON.parse(
      await readFile(join(dataDir, "preferences.json"), "utf8")
    ) as { theme: string };
    expect(saved.theme).toBe("light");
  });

  test("switches the language of the page and the native menu", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await clickMenuItem(electronApp, "language-es");

    await expect(
      appWindow.getByRole("heading", { name: "Panel" })
    ).toBeVisible();
    await expect(appWindow.locator("html")).toHaveAttribute("lang", "es");
    await expect
      .poll(() => menuItemLabel(electronApp, "command-palette"))
      .toBe("Paleta de comandos…");
    await expect
      .poll(() =>
        electronApp.evaluate(
          ({ Menu }) =>
            Menu.getApplicationMenu()?.getMenuItemById("language-es")?.checked
        )
      )
      .toBe(true);
  });

  test("restores the theme, language and sidebar after a restart", async ({
    electronApp,
    appWindow,
    dataDir,
  }) => {
    await waitForShell(appWindow);
    await clickMenuItem(electronApp, "theme-dark");
    await clickMenuItem(electronApp, "language-fr");
    await clickMenuItem(electronApp, "toggle-sidebar");
    await expect(appWindow.locator('[data-slot="sidebar"]')).toHaveAttribute(
      "data-state",
      "collapsed"
    );
    await electronApp.close();

    const again = await launchApp(dataDir);
    try {
      const page = await again.firstWindow();
      // The lock screen is already in French and dark (MASTERPLAN 2.4).
      await expect(page.locator("html")).toHaveClass(/\bdark\b/u);
      await page.getByLabel("Nom d'utilisateur", { exact: true }).fill("admin");
      await page
        .getByLabel("Mot de passe", { exact: true })
        .fill(E2E_ADMIN.password);
      await page.getByRole("button", { name: "Se connecter" }).click();
      await waitForShell(page);
      await expect(
        page.getByRole("heading", { name: "Tableau de bord" })
      ).toBeVisible();
      await expect(page.locator('[data-slot="sidebar"]')).toHaveAttribute(
        "data-state",
        "collapsed"
      );
    } finally {
      await again.close();
    }
  });

  test("asks before discarding unsaved changes on reload", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    // Chromium honours beforeunload only after a user gesture; a user with
    // unsaved changes has typed into the form.
    await appWindow.getByRole("main").click();
    // A dirty form holds the unload exactly like this (UnsavedChangesGuard).
    await appWindow.evaluate(() => {
      document.body.dataset.dirty = "yes";
      window.addEventListener("beforeunload", (event) => {
        event.preventDefault();
      });
    });

    // The native dialog cannot be clicked from Playwright; answer "Stay".
    await electronApp.evaluate(({ dialog }) => {
      dialog.showMessageBoxSync = () => 1;
    });
    await electronApp.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.webContents.reload();
    });
    await appWindow.waitForTimeout(500);
    expect(await appWindow.evaluate(() => document.body.dataset.dirty)).toBe(
      "yes"
    );

    // "Leave without saving" lets the reload through.
    await electronApp.evaluate(({ dialog }) => {
      dialog.showMessageBoxSync = () => 0;
    });
    await electronApp.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.webContents.reload();
    });
    // The page may be mid-navigation when polled; that read counts as "not yet".
    await expect
      .poll(() =>
        appWindow
          .evaluate(() => document.body.dataset.dirty)
          .catch(() => "navigating")
      )
      .toBeUndefined();
  });

  test("works from the keyboard alone", async ({ appWindow }) => {
    await waitForShell(appWindow);
    await appWindow.keyboard.press("Tab");
    const skip = appWindow.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await appWindow.keyboard.press("Enter");
    await expect(appWindow.getByRole("main")).toBeFocused();
  });

  test("loads and works without Content-Security-Policy violations", async ({
    electronApp,
    appWindow,
  }) => {
    const violations: string[] = [];
    appWindow.on("console", (message) => {
      if (/Content Security Policy|Refused to/u.test(message.text())) {
        violations.push(message.text());
      }
    });
    await appWindow.reload();
    await waitForShell(appWindow);
    await clickMenuItem(electronApp, "command-palette");
    await expect(appWindow.getByRole("dialog")).toBeVisible();
    await appWindow.keyboard.press("Escape");
    await appWindow.getByRole("button", { name: "Theme and language" }).click();
    await appWindow.getByRole("menuitemradio", { name: "Dark" }).click();
    await appWindow.keyboard.press("Escape");
    await appWindow.getByRole("link", { name: "About" }).click();
    await expect(
      appWindow.getByRole("heading", { name: "Spendfold" })
    ).toBeVisible();
    expect(violations).toStrictEqual([]);
  });
});
