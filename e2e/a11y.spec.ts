import AxeBuilder from "@axe-core/playwright";

import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

import type { Page } from "@playwright/test";

// MASTERPLAN 4.13 and 7: axe on every screen in both themes (WCAG 2.2 AA).
const SCREENS = [
  { name: "dashboard", path: "/" },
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

      await clickMenuItem(electronApp, "command-palette");
      await appWindow.getByRole("dialog").waitFor();
      expect(await axeViolations(appWindow), "command palette").toStrictEqual(
        []
      );
    });
  }
});
