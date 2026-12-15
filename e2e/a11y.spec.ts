import AxeBuilder from "@axe-core/playwright";

import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

import type { Page } from "@playwright/test";

// MASTERPLAN 4.13 and 7: axe on every screen in both themes (WCAG 2.2 AA).
const SCREENS = [
  { name: "dashboard", path: "/" },
  { name: "expenses", path: "/expenses" },
  { name: "families", path: "/families" },
  { name: "classes", path: "/classes" },
  { name: "users", path: "/users" },
  { name: "about", path: "/help/about" },
  { name: "not found", path: "/missing" },
] as const;

const THEMES = ["light", "dark"] as const;

async function axeViolations(page: Page): Promise<unknown[]> {
  // Legacy mode runs axe inside the page: the default opens a helper page,
  // which Electron does not support (Target.createTarget).
  const results = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return results.violations.map((violation) => ({
    id: violation.id,
    nodes: violation.nodes.map((node) => node.target),
  }));
}

test.describe("accessibility", () => {
  for (const theme of THEMES) {
    test(`has no axe violations in the ${theme} theme`, async ({
      electronApp,
      appWindow,
    }) => {
      await waitForShell(appWindow);
      await clickMenuItem(electronApp, `theme-${theme}`);
      for (const screen of SCREENS) {
        await appWindow.evaluate((path) => {
          window.location.hash = `#${path}`;
        }, screen.path);
        await appWindow
          .getByRole("main")
          .getByRole("heading")
          .first()
          .waitFor();
        expect(await axeViolations(appWindow), screen.name).toStrictEqual([]);
      }

      // A screen with rows, and its form dialog.
      await appWindow.evaluate(() => {
        window.location.hash = "#/families";
      });
      await appWindow.getByRole("button", { name: "New family" }).click();
      const familyDialog = appWindow.getByRole("dialog", {
        name: "New family",
      });
      expect(await axeViolations(appWindow), "family dialog").toStrictEqual([]);
      await familyDialog
        .getByLabel("Name", { exact: true })
        .fill(`Hogar ${theme}`);
      await familyDialog.getByRole("button", { name: "Create family" }).click();
      await expect(familyDialog).toBeHidden();
      await appWindow
        .getByRole("cell", { name: `Hogar ${theme}`, exact: true })
        .waitFor();
      expect(
        await axeViolations(appWindow),
        "families with rows"
      ).toStrictEqual([]);

      await clickMenuItem(electronApp, "command-palette");
      await appWindow
        .getByRole("dialog", { name: "Command palette" })
        .waitFor();
      expect(await axeViolations(appWindow), "command palette").toStrictEqual(
        []
      );
      await appWindow.keyboard.press("Escape");

      // The screens before the shell.
      await clickMenuItem(electronApp, "lock");
      await appWindow.getByRole("heading", { name: "Sign in" }).waitFor();
      expect(await axeViolations(appWindow), "lock").toStrictEqual([]);
      await appWindow
        .getByRole("link", { name: "Forgot your password?" })
        .click();
      await appWindow.getByRole("heading", { name: /Reset/u }).waitFor();
      expect(await axeViolations(appWindow), "recover").toStrictEqual([]);
    });
  }
});

test.describe("accessibility before setup", () => {
  test.use({ folder: "empty" });

  for (const theme of THEMES) {
    test(`the setup wizard has no axe violations in the ${theme} theme`, async ({
      electronApp,
      appWindow,
    }) => {
      await clickMenuItem(electronApp, `theme-${theme}`);
      await appWindow
        .getByRole("heading", { name: "Choose your language" })
        .waitFor();
      expect(await axeViolations(appWindow), "language step").toStrictEqual([]);
      for (const title of ["Choose a theme", "Choose your currency"]) {
        await appWindow.getByRole("button", { name: "Next" }).click();
        await appWindow.getByRole("heading", { name: title }).waitFor();
        expect(await axeViolations(appWindow), title).toStrictEqual([]);
      }
      await appWindow.getByRole("button", { name: "Next" }).click();
      await appWindow
        .getByRole("heading", { name: "Create the administrator" })
        .waitFor();
      expect(await axeViolations(appWindow), "account step").toStrictEqual([]);
    });
  }
});
