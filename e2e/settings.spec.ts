import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

// Settings (MASTERPLAN 4.6 `/settings`; owner decisions, Phase 9).
test.describe("settings", () => {
  test("an admin saves the app settings from Settings…", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await clickMenuItem(electronApp, "go-settings");
    await appWindow
      .getByRole("heading", { name: "Settings", level: 1 })
      .waitFor();

    const title = appWindow.getByLabel("Report title");
    await title.fill("Household 2027");
    const minutes = appWindow.getByLabel("Minutes without activity");
    await minutes.fill("30");
    await appWindow.getByRole("button", { name: "Save settings" }).click();
    await expect(appWindow.getByText("Settings saved.").first()).toBeVisible();

    // Saved in main: a fresh look reads the same values.
    await appWindow.reload();
    await waitForShell(appWindow);
    await clickMenuItem(electronApp, "go-settings");
    await expect(appWindow.getByLabel("Report title")).toHaveValue(
      "Household 2027"
    );
    await expect(appWindow.getByLabel("Minutes without activity")).toHaveValue(
      "30"
    );
  });
});
