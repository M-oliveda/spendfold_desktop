import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import electronPath from "electron";

import {
  APP_DIR,
  appEnv,
  expect,
  launchApp,
  test,
} from "./fixtures/electron-app.ts";

// MASTERPLAN 4.1 and 4.6: navigation, popups and permissions are locked, one
// instance runs per data folder, and the window reopens where it was.
test.describe("app hardening", () => {
  test("blocks navigation away from the app", async ({
    electronApp,
    appWindow,
  }) => {
    await appWindow.waitForLoadState("load");
    await appWindow.evaluate(() => {
      window.location.href = "https://example.com/";
    });
    // Give a navigation the time to start, then ask Electron and the page
    // itself (Playwright's own URL tracking loses a cancelled navigation).
    await appWindow.waitForTimeout(500);
    const mainUrl = await electronApp.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]?.webContents.getURL()
    );
    const pageUrl = await appWindow.evaluate(() => window.location.href);
    expect(mainUrl).toMatch(/^app:\/\/spendfold\//u);
    expect(pageUrl).toMatch(/^app:\/\/spendfold\//u);
  });

  test("denies popups", async ({ electronApp, appWindow }) => {
    const opened = await appWindow.evaluate(
      () => window.open("https://example.com/") !== null
    );
    expect(opened).toBe(false);
    expect(electronApp.windows()).toHaveLength(1);
  });

  test("denies permissions to web content", async ({ appWindow }) => {
    const states = await appWindow.evaluate(async () => {
      const names = ["geolocation", "notifications", "camera"] as const;
      return Promise.all(
        names.map(async (name) => {
          const status = await navigator.permissions.query({
            name,
          });
          return status.state;
        })
      );
    });
    expect(states).toStrictEqual(["denied", "denied", "denied"]);
  });

  test("reopens the window where it was left", async ({ dataDir }) => {
    const wanted = { x: 60, y: 60, width: 1180, height: 820 };
    const first = await launchApp(dataDir);
    const firstPage = await first.firstWindow();
    await firstPage.waitForLoadState("load");
    await first.evaluate(({ BrowserWindow }, bounds) => {
      BrowserWindow.getAllWindows()[0]?.setBounds(bounds);
    }, wanted);
    await first.close();

    const saved = JSON.parse(
      await readFile(join(dataDir, "preferences.json"), "utf8")
    ) as { window?: unknown };
    expect(saved.window).toMatchObject({ maximized: false });

    const second = await launchApp(dataDir);
    try {
      const page = await second.firstWindow();
      await page.waitForLoadState("load");
      const bounds = await second.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0]?.getBounds()
      );
      // The OS may nudge a window by a few pixels (menu bar, frame).
      expect(bounds?.width).toBe(wanted.width);
      expect(bounds?.height).toBe(wanted.height);
      expect(Math.abs((bounds?.x ?? 0) - wanted.x)).toBeLessThanOrEqual(40);
      expect(Math.abs((bounds?.y ?? 0) - wanted.y)).toBeLessThanOrEqual(40);
    } finally {
      await second.close();
    }
  });

  test("a second instance on the same data folder quits at once", async ({
    electronApp,
    appWindow,
    dataDir,
  }) => {
    await appWindow.waitForLoadState("load");
    const exitCode = await new Promise<number | null>((resolve, reject) => {
      // In Node, the electron package exports the binary's path.
      const binary = electronPath as unknown as string;
      const child = spawn(binary, [APP_DIR], {
        env: appEnv(dataDir),
        stdio: "ignore",
      });
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error("The second instance did not quit."));
      }, 20_000);
      child.once("exit", (code) => {
        clearTimeout(timer);
        resolve(code);
      });
    });

    expect(exitCode).toBe(0);
    // The first instance keeps its single window and still answers.
    expect(electronApp.windows()).toHaveLength(1);
    await expect(appWindow.locator("html")).toHaveAttribute("lang", /.+/u);
  });
});
