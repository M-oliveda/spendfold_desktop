import type { Page } from "@playwright/test";

/**
 * The administrator every "ready" data folder has. The password is a
 * throwaway for temporary test folders only.
 */
export const E2E_ADMIN = {
  username: "admin",
  displayName: "Ada Admin",
  password: "e2e admin passphrase",
} as const;

/** The recovery key text shown by the wizard or the Users screen. */
export async function readRecoveryKey(page: Page): Promise<string> {
  const text = await page
    .getByLabel("Recovery key", { exact: true })
    .textContent();
  if (text === null) {
    throw new Error("No recovery key on the screen.");
  }
  return text.trim();
}

/**
 * Runs the setup wizard (MASTERPLAN 4.6 `/setup`) in English with the
 * defaults, creates {@link E2E_ADMIN} and confirms the recovery key. Returns
 * the key; the admin is signed in afterwards.
 */
export async function completeSetup(page: Page): Promise<string> {
  const next = page.getByRole("button", { name: "Next" });
  await page.getByRole("heading", { name: "Choose your language" }).waitFor();
  await next.click();
  await page.getByRole("heading", { name: "Choose a theme" }).waitFor();
  await next.click();
  await page.getByRole("heading", { name: "Choose your currency" }).waitFor();
  await next.click();
  await page.getByLabel("Username", { exact: true }).fill(E2E_ADMIN.username);
  await page
    .getByLabel("Display name", { exact: true })
    .fill(E2E_ADMIN.displayName);
  await page.getByLabel("Password", { exact: true }).fill(E2E_ADMIN.password);
  await page
    .getByLabel("Repeat the password", { exact: true })
    .fill(E2E_ADMIN.password);
  await next.click();

  await page
    .getByRole("heading", { name: "Store your recovery key" })
    .waitFor();
  const key = await readRecoveryKey(page);
  const groups = key.split("-");
  // The wizard asks for two of the seven groups, named "Group N".
  for (let number = 1; number <= groups.length; number += 1) {
    const field = page.getByLabel(`Group ${String(number)}`, { exact: true });
    if ((await field.count()) > 0) {
      await field.fill(groups[number - 1] ?? "");
    }
  }
  await page
    .getByRole("checkbox", {
      name: "I have stored my recovery key in a safe place.",
    })
    .click();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.getByRole("heading", { name: "Spendfold is ready" }).waitFor();
  await page.getByRole("button", { name: "Start using Spendfold" }).click();
  return key;
}

/** Signs in on the lock screen. */
export async function signIn(
  page: Page,
  username: string = E2E_ADMIN.username,
  password: string = E2E_ADMIN.password
): Promise<void> {
  await page.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}
