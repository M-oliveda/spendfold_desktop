import { expect, test } from "./fixtures/electron-app.ts";
import {
  clickMenuItem,
  setContentSize,
  waitForShell,
} from "./fixtures/shell.ts";

// Phase 4 visual snapshots of the shell, at the minimum window size and at
// 1440 and 1920 px wide (AGENTS.md "Phase guardrails"), in both themes.
// Fonts are bundled, but Chromium still renders text differently on each
// OS, so the reference images are taken in the Linux e2e container only
// (`docker compose --profile e2e run --rm e2e`, `--update-snapshots` to
// refresh them).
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
});
