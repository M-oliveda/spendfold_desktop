import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { signIn } from "./fixtures/accounts.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

import type { ElectronApplication, Page } from "@playwright/test";

// Families and classes (MASTERPLAN 4.6 `/families`, `/classes`; Phase 6).
const TEMPORARY = "temporary password 1";
const OWN = "my own viewer passphrase";

async function open(page: Page, path: string, heading: string): Promise<void> {
  await page.evaluate((hash) => {
    window.location.hash = `#${hash}`;
  }, path);
  await page.getByRole("heading", { name: heading, level: 1 }).waitFor();
}

async function createFamily(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: "New family" }).click();
  const dialog = page.getByRole("dialog", { name: "New family" });
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByRole("button", { name: "Create family" }).click();
  await expect(dialog).toBeHidden();
}

async function createClass(
  page: Page,
  family: string,
  name: string
): Promise<void> {
  await page.getByRole("button", { name: "New class" }).click();
  const dialog = page.getByRole("dialog", { name: "New class" });
  await dialog.getByRole("combobox", { name: "Family" }).click();
  await page.getByRole("option", { name: family }).click();
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByRole("button", { name: "Create class" }).click();
  await expect(dialog).toBeHidden();
}

async function rowAction(
  page: Page,
  name: string,
  action: string
): Promise<void> {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

/**
 * Replaces the native save dialog in main with one that answers `path`:
 * Playwright cannot drive native dialogs. The app reads
 * `dialog.showSaveDialog` on every call (src/main/index.ts).
 */
async function answerSaveDialog(
  electronApp: ElectronApplication,
  path: string
): Promise<void> {
  await electronApp.evaluate(({ dialog }, filePath) => {
    Object.assign(dialog, {
      showSaveDialog: () => Promise.resolve({ canceled: false, filePath }),
    });
  }, path);
}

test.describe("families and classes", () => {
  test("an admin builds, exports and cleans up the catalog", async ({
    electronApp,
    appWindow,
    dataDir,
  }) => {
    await waitForShell(appWindow);
    await appWindow.getByRole("link", { name: "Families" }).click();
    await appWindow
      .getByRole("heading", { name: "Families", level: 1 })
      .waitFor();
    await expect(appWindow.getByText("No families yet")).toBeVisible();

    await createFamily(appWindow, "Educación");
    await createFamily(appWindow, "=Formula");
    // Names are unique without regard to case, also beyond ASCII (D11).
    await appWindow.getByRole("button", { name: "New family" }).click();
    const duplicate = appWindow.getByRole("dialog", { name: "New family" });
    await duplicate.getByLabel("Name", { exact: true }).fill("EDUCACIÓN");
    await duplicate.getByRole("button", { name: "Create family" }).click();
    await expect(
      duplicate.getByText(/A family with this name already exists/u)
    ).toBeVisible();
    await duplicate.getByRole("button", { name: "Cancel" }).click();
    await expect(duplicate).toBeHidden();

    await rowAction(appWindow, "Educación", "View classes");
    await appWindow
      .getByRole("heading", { name: "Classes", level: 1 })
      .waitFor();
    await createClass(appWindow, "Educación", "Libros");
    await expect(
      appWindow.getByRole("cell", { name: "Libros", exact: true })
    ).toBeVisible();

    // A family with classes cannot be deleted (D10).
    await open(appWindow, "/families", "Families");
    await expect(
      appWindow.getByRole("row", { name: /Educación/u }).getByRole("cell", {
        name: "1",
        exact: true,
      })
    ).toBeVisible();
    await rowAction(appWindow, "Educación", "Delete");
    const blocked = appWindow.getByRole("alertdialog", {
      name: "Educación can't be deleted",
    });
    await expect(blocked.getByText(/It still has 1 class/u)).toBeVisible();
    await blocked.getByRole("button", { name: "Close" }).click();

    // CSV (MASTERPLAN 4.8): BOM, translated header, formula guard.
    const csv = join(dataDir, "families.csv");
    await answerSaveDialog(electronApp, csv);
    await appWindow.getByRole("button", { name: "Export CSV" }).click();
    await expect(
      appWindow.getByText("The CSV file was saved.").first()
    ).toBeVisible();
    expect(await readFile(csv, "utf8")).toBe(
      "﻿Name,Description,Classes,Expenses\r\n'=Formula,,0,0\r\nEducación,,1,0\r\n"
    );

    // Delete the class, then the family.
    await open(appWindow, "/classes", "Classes");
    await rowAction(appWindow, "Libros", "Delete");
    await appWindow
      .getByRole("alertdialog", { name: "Delete Libros?" })
      .getByRole("button", { name: "Delete class" })
      .click();
    await expect(
      appWindow.getByText("Create the first one", { exact: false })
    ).toBeVisible();
    await open(appWindow, "/families", "Families");
    await rowAction(appWindow, "Educación", "Delete");
    await appWindow
      .getByRole("alertdialog", { name: "Delete Educación?" })
      .getByRole("button", { name: "Delete family" })
      .click();
    await expect(
      appWindow.getByRole("cell", { name: "Educación", exact: true })
    ).toBeHidden();
  });

  test("a viewer reads the catalog but cannot change it", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await open(appWindow, "/families", "Families");
    await createFamily(appWindow, "Hogar");

    await appWindow.getByRole("link", { name: "Users" }).click();
    await appWindow.getByRole("button", { name: "New user" }).click();
    const dialog = appWindow.getByRole("dialog", { name: "New user" });
    await dialog.getByLabel("Username", { exact: true }).fill("vera");
    await dialog.getByLabel("Display name", { exact: true }).fill("Vera");
    await dialog
      .getByLabel("Temporary password", { exact: true })
      .fill(TEMPORARY);
    await dialog.getByRole("button", { name: "Create user" }).click();
    await expect(dialog).toBeHidden();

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

    await appWindow.getByRole("link", { name: "Families" }).click();
    await expect(
      appWindow.getByRole("cell", { name: "Hogar", exact: true })
    ).toBeVisible();
    await expect(
      appWindow.getByRole("button", { name: "New family" })
    ).toHaveCount(0);
    await appWindow.getByRole("button", { name: "Actions for Hogar" }).click();
    await expect(appWindow.getByRole("menuitem")).toHaveCount(1);
    await appWindow.keyboard.press("Escape");
    await open(appWindow, "/classes", "Classes");
    await expect(
      appWindow.getByRole("button", { name: "New class" })
    ).toHaveCount(0);
    await expect(
      appWindow.getByRole("button", { name: "Export CSV" })
    ).toBeEnabled();
  });
});
