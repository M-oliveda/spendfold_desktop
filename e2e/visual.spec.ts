import { createClass, createFamily, open } from "./fixtures/catalog.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import {
  clickMenuItem,
  setContentSize,
  waitForShell,
} from "./fixtures/shell.ts";

import type { SpendfoldApi } from "../src/shared/ipc/api.ts";
import type { Page } from "@playwright/test";

// Phase 4 visual snapshots of the shell, at the minimum window size and at
// 1440 and 1920 px wide (AGENTS.md "Phase guardrails"), in both themes.
// Fonts are bundled, but Chromium still renders text differently on each
// OS, so the reference images are taken in the Linux e2e container only
// (`docker compose --profile e2e run --rm e2e`, `--update-snapshots` to
// refresh them).
/** A family "Hogar" with the class "Luz", made through the UI. */
async function makeCatalog(page: Page): Promise<void> {
  await open(page, "/families", "Families");
  await createFamily(page, "Hogar");
  await open(page, "/classes", "Classes");
  await createClass(page, "Hogar", "Luz");
}

const SIZES = [
  { width: 1024, height: 700 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;

test.describe("visual snapshots", () => {
  test.skip(
    process.platform !== "linux",
    "Reference images are rendered on Linux only: text rendering differs by OS."
  );

  for (const theme of ["light", "dark"] as const) {
    test(`shell in the ${theme} theme`, async ({ electronApp, appWindow }) => {
      await waitForShell(appWindow);
      await clickMenuItem(electronApp, `theme-${theme}`);
      for (const size of SIZES) {
        await setContentSize(electronApp, size.width, size.height);
        await expect
          .poll(() => appWindow.evaluate(() => window.innerWidth))
          .toBe(size.width);
        await expect(appWindow).toHaveScreenshot(
          `dashboard-${theme}-${String(size.width)}.png`,
          { animations: "disabled", caret: "hide" }
        );
      }
    });
  }

  // Phase 7: the Expenses screen with rows, at the minimum window size. A
  // custom December 2026 range keeps the image the same on every day.
  for (const theme of ["light", "dark"] as const) {
    test(`expenses in the ${theme} theme`, async ({
      electronApp,
      appWindow,
    }) => {
      await waitForShell(appWindow);
      await makeCatalog(appWindow);
      await appWindow.evaluate(async () => {
        const api = (globalThis as unknown as { spendfold: SpendfoldApi })
          .spendfold;
        const options = await api.classes.options();
        const classId = options.ok ? options.data[0]?.id : undefined;
        if (classId === undefined) {
          throw new Error("No class");
        }
        for (const [spentOn, amountMinor, receiptNumber] of [
          ["2026-12-03", 4599, "F-104"],
          ["2026-12-09", 125_000, null],
          ["2026-12-14", 1890, "T-77"],
        ] as const) {
          await api.expenses.create({
            classId,
            spentOn,
            amountMinor,
            receiptNumber,
            notes: null,
          });
        }
      });
      // The catalog's "created" toasts must be gone from the image.
      await expect(appWindow.getByText("Luz was created.")).toBeHidden({
        timeout: 15_000,
      });
      await clickMenuItem(electronApp, `theme-${theme}`);
      await setContentSize(electronApp, 1024, 700);
      await expect
        .poll(() => appWindow.evaluate(() => window.innerWidth))
        .toBe(1024);
      await open(
        appWindow,
        "/expenses?period=custom&from=2026-12-01&to=2026-12-31",
        "Expenses"
      );
      await appWindow.getByRole("region", { name: "Totals" }).waitFor();
      await expect(appWindow).toHaveScreenshot(`expenses-${theme}-1024.png`, {
        animations: "disabled",
        caret: "hide",
      });
    });
  }

  // Phase 8: a report by family with its chart, at the minimum window size,
  // on a fixed December 2026 range.
  for (const theme of ["light", "dark"] as const) {
    test(`reports in the ${theme} theme`, async ({
      electronApp,
      appWindow,
    }) => {
      await waitForShell(appWindow);
      await makeCatalog(appWindow);
      await open(appWindow, "/families", "Families");
      await createFamily(appWindow, "Ocio");
      await open(appWindow, "/classes", "Classes");
      await createClass(appWindow, "Ocio", "Cine");
      await appWindow.evaluate(async () => {
        const api = (globalThis as unknown as { spendfold: SpendfoldApi })
          .spendfold;
        const options = await api.classes.options();
        const ids = options.ok ? options.data.map((option) => option.id) : [];
        for (const [index, amountMinor] of [125_000, 4599, 1890].entries()) {
          await api.expenses.create({
            classId: ids[index % ids.length] ?? 0,
            spentOn: "2026-12-10",
            amountMinor,
          });
        }
      });
      await expect(appWindow.getByText("Cine was created.")).toBeHidden({
        timeout: 15_000,
      });
      await clickMenuItem(electronApp, `theme-${theme}`);
      await setContentSize(electronApp, 1024, 700);
      await expect
        .poll(() => appWindow.evaluate(() => window.innerWidth))
        .toBe(1024);
      await open(
        appWindow,
        "/reports?period=custom&from=2026-12-01&to=2026-12-31",
        "Reports"
      );
      await appWindow
        .getByRole("table", { name: "Totals by family" })
        .waitFor();
      await expect(appWindow).toHaveScreenshot(`reports-${theme}-1024.png`, {
        animations: "disabled",
        caret: "hide",
      });
    });
  }
});
