import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { _electron as electron, test as base } from "@playwright/test";

import type { ElectronApplication, Page } from "@playwright/test";

/**
 * The project folder, not out/main/index.js: Electron then reads
 * package.json, so the app's name and version are its own, not Electron's.
 */
export const APP_DIR = join(import.meta.dirname, "../..");

/**
 * The environment for one app instance: the runner's, without the dev server
 * URL (tests use the build), and with its own data folder.
 */
export function appEnv(dataDir: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "ELECTRON_RENDERER_URL") {
      env[key] = value;
    }
  }
  env.SPENDFOLD_DATA_DIR = dataDir;
  return env;
}

/** Launches the built app on `dataDir`. Close it when done. */
export function launchApp(dataDir: string): Promise<ElectronApplication> {
  // Playwright adds --no-sandbox to Electron unless chromiumSandbox is true,
  // which would test an unsandboxed renderer. Never remove this option.
  return electron.launch({
    args: [APP_DIR],
    env: appEnv(dataDir),
    chromiumSandbox: true,
  });
}

interface IElectronFixtures {
  readonly dataDir: string;
  readonly electronApp: ElectronApplication;
  readonly appWindow: Page;
}

/**
 * Launches the built app with a fresh `SPENDFOLD_DATA_DIR` per test and
 * removes it afterwards, so tests never touch a real data folder.
 */
export const test = base.extend<IElectronFixtures>({
  dataDir: async ({}, use) => {
    const dir = await mkdtemp(join(tmpdir(), "spendfold-e2e-"));
    await use(dir);
    await rm(dir, { recursive: true, force: true });
  },
  electronApp: async ({ dataDir }, use) => {
    const app = await launchApp(dataDir);
    await use(app);
    await app.close();
  },
  appWindow: async ({ electronApp }, use) => {
    const page = await electronApp.firstWindow();
    await page.waitForLoadState("domcontentloaded");
    await use(page);
  },
});

export { expect } from "@playwright/test";
