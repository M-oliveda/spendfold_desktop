import type { ElectronApplication, Page } from "@playwright/test";

/**
 * Clicks a native menu item by id (src/main/app/menu.ts `MENU_IDS`).
 * Playwright's keyboard goes straight to the page and never reaches the
 * native menu's accelerators, so tests click the menu items themselves.
 */
export async function clickMenuItem(
  electronApp: ElectronApplication,
  id: string
): Promise<void> {
  const found = await electronApp.evaluate(({ Menu }, itemId) => {
    const item = Menu.getApplicationMenu()?.getMenuItemById(itemId);
    if (item === null || item === undefined) {
      return false;
    }
    // Electron types `MenuItem.click` as `Function`; ours take no arguments.
    (item.click as () => void)();
    return true;
  }, id);
  if (!found) {
    throw new Error(`No menu item ${id}`);
  }
}

/** The label of a native menu item, or `undefined` when it does not exist. */
export function menuItemLabel(
  electronApp: ElectronApplication,
  id: string
): Promise<string | undefined> {
  return electronApp.evaluate(
    ({ Menu }, itemId) =>
      Menu.getApplicationMenu()?.getMenuItemById(itemId)?.label,
    id
  );
}

/** Waits until the shell has rendered its first screen. */
export async function waitForShell(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  await page.getByRole("navigation", { name: /.+/u }).first().waitFor();
  await page.locator('[data-slot="sidebar"]').waitFor();
}

/** Sets the window's content area, which the layout sees as the viewport. */
export async function setContentSize(
  electronApp: ElectronApplication,
  width: number,
  height: number
): Promise<void> {
  await electronApp.evaluate(
    ({ BrowserWindow }, size) => {
      const [main] = BrowserWindow.getAllWindows();
      main?.unmaximize();
      main?.setContentSize(size.width, size.height);
    },
    { width, height }
  );
}
