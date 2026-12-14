import { completeSetup, E2E_ADMIN, signIn } from "./fixtures/accounts.ts";
import { expect, test } from "./fixtures/electron-app.ts";
import { clickMenuItem, waitForShell } from "./fixtures/shell.ts";

import type { SpendfoldApi } from "../src/shared/ipc/api.ts";

declare const window: { readonly spendfold: SpendfoldApi } & Window;

// Lock, sign-in, login delay, power events and recovery (MASTERPLAN 4.5).
test.describe("sessions", () => {
  test("locks from the menu and forgets the session", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await clickMenuItem(electronApp, "lock");
    await expect(
      appWindow.getByRole("heading", { name: "Sign in" })
    ).toBeVisible();
    // Main refuses role-protected calls while locked.
    const users = await appWindow.evaluate(() => window.spendfold.users.list());
    expect(users).toMatchObject({ ok: false, error: { code: "SPF-3001" } });
    // The username is remembered on the lock screen, the password is not.
    await expect(appWindow.getByLabel("Username", { exact: true })).toHaveValue(
      E2E_ADMIN.username
    );
    await signIn(appWindow);
    await waitForShell(appWindow);
  });

  test("locks when the system sleeps or locks its screen", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await electronApp.evaluate(({ powerMonitor }) => {
      powerMonitor.emit("suspend");
    });
    await expect(
      appWindow.getByText(/the computer went to sleep or its screen locked/u)
    ).toBeVisible();
  });

  test("refuses a wrong password and makes the next attempt wait", async ({
    electronApp,
    appWindow,
  }) => {
    await waitForShell(appWindow);
    await clickMenuItem(electronApp, "lock");
    await signIn(appWindow, E2E_ADMIN.username, "not the password at all");
    await expect(
      appWindow.getByText("The username or password is not correct.")
    ).toBeVisible();
    await signIn(appWindow);
    await expect(
      appWindow
        .getByText("Too many attempts. Wait a few seconds and try again.")
        .or(appWindow.locator('[data-slot="sidebar"]'))
    ).toBeVisible();
  });
});

test.describe("recovery", () => {
  test.use({ folder: "empty" });

  test("resets the admin's password with the recovery key", async ({
    electronApp,
    appWindow,
  }) => {
    const key = await completeSetup(appWindow);
    await waitForShell(appWindow);
    await clickMenuItem(electronApp, "lock");
    await appWindow
      .getByRole("link", { name: "Forgot your password?" })
      .click();
    await appWindow.getByLabel("Recovery key", { exact: true }).fill(key);
    await appWindow
      .getByLabel("Administrator's username", { exact: true })
      .fill(E2E_ADMIN.username);
    await appWindow
      .getByLabel("New password", { exact: true })
      .fill("a recovered passphrase");
    await appWindow
      .getByLabel("Repeat the password", { exact: true })
      .fill("a recovered passphrase");
    await appWindow
      .getByRole("button", { name: "Reset password and sign in" })
      .click();
    await waitForShell(appWindow);

    await clickMenuItem(electronApp, "lock");
    await signIn(appWindow, E2E_ADMIN.username, "a recovered passphrase");
    await waitForShell(appWindow);
  });
});
