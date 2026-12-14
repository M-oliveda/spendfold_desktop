import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { _electron as electron, test as base } from "@playwright/test";

import { completeSetup, signIn } from "./accounts.ts";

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

/** The app's first window, loaded. */
export async function firstPage(app: ElectronApplication): Promise<Page> {
  const page = await app.firstWindow();
  await page.waitForLoadState("domcontentloaded");
  return page;
}

/** What a test's data folder starts as. */
export type FolderPreset = "ready" | "empty";

interface IElectronFixtures {
  /**
   * `ready` (default): a set-up folder with {@link E2E_ADMIN}, and
   * `appWindow` signed in. `empty`: a first run, `appWindow` on `/setup`.
   */
  readonly folder: FolderPreset;
  readonly dataDir: string;
  readonly electronApp: ElectronApplication;
  readonly appWindow: Page;
}

interface IWorkerFixtures {
  /** A folder set up once per worker through the wizard, copied per test. */
  readonly readyFolder: string;
}

/**
 * Launches the built app with a fresh `SPENDFOLD_DATA_DIR` per test and
 * removes it afterwards, so tests never touch a real data folder. A "ready"
 * folder is built once through the real setup wizard (with production
 * Argon2id cost; there is no test-only shortcut in the app) and copied.
 */
export const test = base.extend<IElectronFixtures, IWorkerFixtures>({
  folder: ["ready", { option: true }],
  readyFolder: [
    async ({}, use) => {
      const dir = await mkdtemp(join(tmpdir(), "spendfold-e2e-ready-"));
      const app = await launchApp(dir);
      try {
        await completeSetup(await firstPage(app));
      } finally {
        await app.close();
      }
      // Electron's own profile is per instance; each copy makes its own.
      await rm(join(dir, "electron-profile"), { recursive: true, force: true });
      await use(dir);
      await rm(dir, { recursive: true, force: true });
    },
    { scope: "worker", timeout: 60_000 },
  ],
  dataDir: async ({ folder, readyFolder }, use) => {
    const dir = await mkdtemp(join(tmpdir(), "spendfold-e2e-"));
    if (folder === "ready") {
      await cp(readyFolder, dir, { recursive: true });
    }
    await use(dir);
    await rm(dir, { recursive: true, force: true });
  },
  electronApp: async ({ dataDir }, use) => {
    const app = await launchApp(dataDir);
    await use(app);
    await app.close();
  },
  appWindow: async ({ electronApp, folder }, use) => {
    const page = await firstPage(electronApp);
    if (folder === "ready") {
      await signIn(page);
      await page.locator('[data-slot="sidebar"]').waitFor();
    }
    await use(page);
  },
});

export { expect } from "@playwright/test";
