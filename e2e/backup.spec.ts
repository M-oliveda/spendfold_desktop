import { stat } from "node:fs/promises";
import { join } from "node:path";

import { E2E_ADMIN, signIn } from "./fixtures/accounts.ts";
import {
  answerOpenDialog,
  answerSaveDialog,
  createFamily,
  open,
} from "./fixtures/catalog.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

// Backup export and import (MASTERPLAN 4.10, ADR 0010; owner decisions,
// Phase 9): the data comes back as it was when exported.
test.describe("backup", () => {
  test("an admin exports, changes the data and imports it back", async ({
    electronApp,
    appWindow,
    dataDir,
  }) => {
    await waitForShell(appWindow);
    await open(appWindow, "/families", "Families");
    await createFamily(appWindow, "Kept");

    // Export.
    const backup = join(dataDir, "kept.spendfold");
    await answerSaveDialog(electronApp, backup);
    await clickMenuItem(electronApp, "go-settings");
    await appWindow.getByRole("button", { name: "Export backup…" }).click();
    await expect(appWindow.getByText("Backup saved").first()).toBeVisible();
    expect((await stat(backup)).size).toBeGreaterThan(0);

    // A change after the backup, which the import undoes.
    await open(appWindow, "/families", "Families");
    await createFamily(appWindow, "Lost");

    // Import with the backup's administrator.
    await answerOpenDialog(electronApp, backup);
    await clickMenuItem(electronApp, "go-settings");
    await appWindow.getByRole("button", { name: "Import backup…" }).click();
    const dialog = appWindow.getByRole("dialog", {
      name: "Import this backup?",
    });
    await dialog
      .getByLabel("Administrator's username in the backup")
      .fill(E2E_ADMIN.username);
    await dialog
      .getByLabel("Administrator's password in the backup")
      .fill(E2E_ADMIN.password);
    await dialog
      .getByRole("button", { name: "Replace data with backup" })
      .click();

    await expect(
      appWindow.getByText(/Sign in with an account from the backup/u)
    ).toBeVisible();
    await signIn(appWindow, E2E_ADMIN.username, E2E_ADMIN.password);
    await waitForShell(appWindow);
    await open(appWindow, "/families", "Families");
    await expect(
      appWindow.getByRole("cell", { name: "Kept", exact: true })
    ).toBeVisible();
    await expect(
      appWindow.getByRole("cell", { name: "Lost", exact: true })
    ).toHaveCount(0);
    // The replaced files stay until the next import.
    expect((await stat(join(dataDir, "spendfold.db.previous"))).isFile()).toBe(
      true
    );
  });

  test("a file that is not a backup is refused", async ({
    electronApp,
    appWindow,
    dataDir,
  }) => {
    await waitForShell(appWindow);
    await answerOpenDialog(electronApp, join(dataDir, "preferences.json"));
    await clickMenuItem(electronApp, "go-settings");
    await appWindow.getByRole("button", { name: "Import backup…" }).click();
    await expect(
      appWindow.getByText("This file is not a Spendfold backup.")
    ).toBeVisible();
  });
});
