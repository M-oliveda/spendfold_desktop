import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { completeSetup, E2E_ADMIN } from "./fixtures/accounts.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import { waitForShell } from "./fixtures/shell.ts";

// The first-run wizard (MASTERPLAN 4.6 `/setup`, D17) on an empty folder.
test.use({ folder: "empty" });

test.describe("setup wizard", () => {
  test("creates an encrypted folder and signs the admin in", async ({
    appWindow,
    dataDir,
  }) => {
    await expect(appWindow.getByText("Step 1 of 6")).toBeVisible();
    const key = await completeSetup(appWindow);
    expect(key).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{2}$/u);
    await waitForShell(appWindow);
    await expect(
      appWindow.getByRole("button", {
        name: `Account menu of ${E2E_ADMIN.displayName}`,
      })
    ).toBeVisible();

    // The database is encrypted and the keyring holds no secret in clear.
    const database = await readFile(join(dataDir, "spendfold.db"));
    expect(database.includes(Buffer.from("SQLite format 3"))).toBe(false);
    expect(database.includes(Buffer.from(E2E_ADMIN.displayName))).toBe(false);
    const keyring = await readFile(join(dataDir, "keyring.json"), "utf8");
    expect(keyring).not.toContain(E2E_ADMIN.password);
    expect(keyring).not.toContain(key.replaceAll("-", ""));
  });

  test("applies the language chosen on the first step", async ({
    appWindow,
  }) => {
    await appWindow.getByRole("radio", { name: "Français" }).click();
    await expect(
      appWindow.getByRole("heading", { name: "Choisissez votre langue" })
    ).toBeVisible();
    await expect(appWindow.locator("html")).toHaveAttribute("lang", "fr");
  });

  test("never leaves the wizard before the folder exists", async ({
    appWindow,
  }) => {
    await appWindow
      .getByRole("heading", { name: "Choose your language" })
      .waitFor();
    await appWindow.evaluate(() => {
      window.location.hash = "#/users";
    });
    await expect(
      appWindow.getByRole("heading", { name: "Choose your language" })
    ).toBeVisible();
  });
});
