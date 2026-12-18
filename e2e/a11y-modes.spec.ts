import { expect, test } from "./fixtures/electron-app.ts";
import { setContentSize, waitForShell } from "./fixtures/shell.ts";

import type { Page } from "@playwright/test";

// MASTERPLAN 4.13: keyboard only, reduced motion, the OS's high contrast
// (forced colors) and text scaling, on top of the axe checks in
// a11y.spec.ts.

async function go(page: Page, path: string): Promise<void> {
  await page.evaluate((hash) => {
    window.location.hash = `#${hash}`;
  }, path);
  await page.getByRole("main").getByRole("heading").first().waitFor();
}

/** The focused element's outline, which forced colors keep (rings vanish). */
function focusOutline(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (element === null) {
      return "none";
    }
    const style = getComputedStyle(element);
    return `${style.outlineStyle} ${style.outlineWidth}`;
  });
}

test.describe("accessibility modes", () => {
  test("works from the keyboard alone", async ({ appWindow }) => {
    await waitForShell(appWindow);
    await appWindow.keyboard.press("Tab");
    const skip = appWindow.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await appWindow.keyboard.press("Enter");
    await expect(appWindow.getByRole("main")).toBeFocused();

    const help = appWindow.getByRole("link", { name: "Help center" });
    await help.focus();
    await appWindow.keyboard.press("Enter");
    await expect(
      appWindow.getByRole("heading", { name: "Help center", level: 1 })
    ).toBeVisible();
    // The search field, then each topic, in reading order.
    await appWindow.getByRole("searchbox", { name: "Search help" }).focus();
    await appWindow.keyboard.press("Tab");
    await expect(
      appWindow
        .getByRole("navigation", { name: "Help topics" })
        .getByRole("link", { name: "Getting started" })
    ).toBeFocused();
    await appWindow.keyboard.press("Enter");
    await expect(
      appWindow.getByRole("heading", { name: "Getting started", level: 1 })
    ).toBeVisible();
  });

  test("stops animations with reduced motion", async ({ appWindow }) => {
    await waitForShell(appWindow);
    await appWindow.emulateMedia({ reducedMotion: "reduce" });
    const duration = await appWindow
      .locator('[data-slot="sidebar"] [data-slot="sidebar-gap"]')
      .evaluate((element) => getComputedStyle(element).transitionDuration);
    expect(Number.parseFloat(duration)).toBeLessThan(0.001);
  });

  test("keeps focus visible in forced colors", async ({ appWindow }) => {
    await waitForShell(appWindow);
    await appWindow.emulateMedia({ forcedColors: "active" });
    for (const path of ["/", "/help", "/families"]) {
      await go(appWindow, path);
      await appWindow.keyboard.press("Tab");
      await appWindow.keyboard.press("Tab");
      const outline = await focusOutline(appWindow);
      expect(outline, path).not.toMatch(/^none|\b0px$/u);
    }
  });

  test("reflows at 200% zoom without sideways scrolling", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await setContentSize(electronApp, 1280, 800);
    await electronApp.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.webContents.setZoomFactor(2);
    });
    for (const path of ["/", "/help", "/help/backup", "/settings"]) {
      await go(appWindow, path);
      const overflow = await appWindow.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
});
