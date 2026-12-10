import { defineConfig } from "@playwright/test";

// End-to-end tests launch the electron-vite build (`npm run build` first)
// through Playwright's `_electron` API, with a fresh data folder per test
// (e2e/fixtures/electron-app.ts). Electron tests need no browser download.
export default defineConfig({
  testDir: "./e2e",
  // One Electron instance at a time: the app holds a single-writer database.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
