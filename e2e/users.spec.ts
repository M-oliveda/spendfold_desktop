import { E2E_ADMIN, signIn } from "./fixtures/accounts.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

import type { Page } from "@playwright/test";

// Users and roles (MASTERPLAN 4.5, 4.6 `/users`).
const TEMPORARY = "temporary password 1";
const OWN = "my own viewer passphrase";

async function createUser(
  page: Page,
  username: string,
  role: "Viewer" | "Editor" | "Administrator"
): Promise<void> {
  await page.getByRole("button", { name: "New user" }).click();
  const dialog = page.getByRole("dialog", { name: "New user" });
  await dialog.getByLabel("Username", { exact: true }).fill(username);
  await dialog.getByLabel("Display name", { exact: true }).fill(username);
  await dialog.getByRole("combobox", { name: "Role" }).click();
  await page.getByRole("option", { name: role }).click();
  await dialog
    .getByLabel("Temporary password", { exact: true })
    .fill(TEMPORARY);
  await dialog.getByRole("button", { name: "Create user" }).click();
  await expect(dialog).toBeHidden();
}

test.describe("users", () => {
  test("an admin adds a viewer, who must change the password", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await appWindow.getByRole("link", { name: "Users" }).click();
    await createUser(appWindow, "vera", "Viewer");
    await expect(
      appWindow.getByRole("cell", { name: "vera", exact: true }).first()
    ).toBeVisible();

    await clickMenuItem(electronApp, "lock");
    await signIn(appWindow, "vera", TEMPORARY);
    await appWindow
      .getByLabel("Temporary password", { exact: true })
      .fill(TEMPORARY);
    await appWindow.getByLabel("New password", { exact: true }).fill(OWN);
    await appWindow
      .getByLabel("Repeat the password", { exact: true })
      .fill(OWN);
    await appWindow.getByRole("button", { name: "Save password" }).click();
    await waitForShell(appWindow);

    // A viewer sees no Users screen, in the sidebar or by address.
    await expect(appWindow.getByRole("link", { name: "Users" })).toHaveCount(0);
    await appWindow.evaluate(() => {
      window.location.hash = "#/users";
    });
    await expect(
      appWindow.getByRole("heading", { name: "Page not found" })
    ).toBeVisible();
  });

  test("a deactivated account cannot sign in, the last admin stays", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await appWindow.getByRole("link", { name: "Users" }).click();
    await createUser(appWindow, "otto", "Editor");
    await appWindow.getByRole("button", { name: "Actions for otto" }).click();
    await appWindow.getByRole("menuitem", { name: "Deactivate" }).click();
    await appWindow
      .getByRole("alertdialog")
      .getByRole("button", { name: "Deactivate" })
      .click();
    await expect(
      appWindow.getByRole("row", { name: /otto/u }).getByText("Inactive")
    ).toBeVisible();

    // The only admin cannot demote itself.
    await appWindow
      .getByRole("button", { name: `Actions for ${E2E_ADMIN.username}` })
      .click();
    await appWindow.getByRole("menuitem", { name: "Edit" }).click();
    const dialog = appWindow.getByRole("dialog", { name: /^Edit/u });
    await dialog.getByRole("combobox", { name: "Role" }).click();
    await appWindow.getByRole("option", { name: "Editor" }).click();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByText(/last active administrator/u)).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await clickMenuItem(electronApp, "lock");
    await signIn(appWindow, "otto", TEMPORARY);
    await expect(
      appWindow.getByText("The username or password is not correct.")
    ).toBeVisible();
  });
});
