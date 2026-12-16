import { E2E_ADMIN, signIn } from "./fixtures/accounts.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

// The help center (MASTERPLAN 4.9, owner decisions Phase 10): in the shell
// at /help, before sign-in at /guide, and from error messages.
test.describe("help", () => {
  test("opens from the Help menu and searches the articles", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await clickMenuItem(electronApp, "help");
    const main = appWindow.getByRole("main");
    await expect(
      main.getByRole("heading", { name: "Help center", level: 1 })
    ).toBeVisible();

    const topics = appWindow.getByRole("navigation", { name: "Help topics" });
    await topics.getByRole("searchbox", { name: "Search help" }).fill("CSV");
    await topics.getByRole("link", { name: /Families and classes/u }).click();
    await expect(
      main.getByRole("heading", { name: "Families and classes", level: 1 })
    ).toBeVisible();

    await topics.getByRole("searchbox").fill("");
    await topics.getByRole("link", { name: "Keyboard shortcuts" }).click();
    await expect(
      main.getByRole("table", { name: "Shortcuts of the File menu" })
    ).toContainText("Ctrl+N");
  });

  test("links an error to its explanation, even before sign-in", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await appWindow.evaluate(() => {
      window.location.hash = "#/guide/backup";
    });
    // Signed in, the guide's pages open in the shell's help.
    await expect(appWindow).toHaveURL(/#\/help\/backup$/u);
    await expect(
      appWindow.getByRole("heading", { name: "Backup", level: 1 })
    ).toBeVisible();

    await clickMenuItem(electronApp, "lock");
    await signIn(appWindow, E2E_ADMIN.username, "not the password at all");
    await appWindow
      .getByRole("link", { name: "SPF-3004 · What does this mean?" })
      .click();
    // Without a session the gate opens the same entry in the guide.
    await expect(appWindow).toHaveURL(/#\/guide\/error-codes\/SPF-3004$/u);
    const entry = appWindow.getByRole("region", { name: "SPF-3004" });
    await expect(entry).toBeFocused();
    await expect(entry).toContainText("Check Caps Lock");

    await appWindow.getByRole("link", { name: "Back to Spendfold" }).click();
    await expect(
      appWindow.getByRole("heading", { name: "Sign in", exact: true })
    ).toBeVisible();
  });
});
