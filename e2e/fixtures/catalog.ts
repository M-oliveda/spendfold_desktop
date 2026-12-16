import { expect } from "@playwright/test";

import type { ElectronApplication, Page } from "@playwright/test";

// Steps the catalog and expenses specs share: open a screen, create a
// family or a class through the UI, use a row's actions, and answer the
// native save dialog.

/** Opens a shell screen by its path and waits for its heading. */
export async function open(
  page: Page,
  path: string,
  heading: string
): Promise<void> {
  await page.evaluate((hash) => {
    window.location.hash = `#${hash}`;
  }, path);
  await page.getByRole("heading", { name: heading, level: 1 }).waitFor();
}

/** Creates a family through the New family dialog. */
export async function createFamily(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: "New family" }).click();
  const dialog = page.getByRole("dialog", { name: "New family" });
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByRole("button", { name: "Create family" }).click();
  await expect(dialog).toBeHidden();
}

/** Creates a class in `family` through the New class dialog. */
export async function createClass(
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

/** Opens a row's actions menu and picks `action`. */
export async function rowAction(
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
export async function answerSaveDialog(
  electronApp: ElectronApplication,
  path: string
): Promise<void> {
  await electronApp.evaluate(({ dialog }, filePath) => {
    Object.assign(dialog, {
      showSaveDialog: () => Promise.resolve({ canceled: false, filePath }),
    });
  }, path);
}

/**
 * Replaces the native open dialog in main with one that answers `path`
 * (backup import). The app reads `dialog.showOpenDialog` on every call.
 */
export async function answerOpenDialog(
  electronApp: ElectronApplication,
  path: string
): Promise<void> {
  await electronApp.evaluate(({ dialog }, filePath) => {
    Object.assign(dialog, {
      showOpenDialog: () =>
        Promise.resolve({ canceled: false, filePaths: [filePath] }),
    });
  }, path);
}
