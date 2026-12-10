import { readlink } from "node:fs/promises";

import { expect, test } from "./fixtures/electron-app";

test.describe("blank secure window", () => {
  test("opens the renderer from app://spendfold/", async ({ appWindow }) => {
    await expect(appWindow).toHaveURL(/^app:\/\/spendfold\/index\.html/);
    await expect(appWindow).toHaveTitle("Spendfold");
    await expect(appWindow.getByRole("main")).toBeAttached();
  });

  test("opens at the minimum window size or larger", async ({
    electronApp,
    appWindow,
  }) => {
    await appWindow.waitForLoadState("load");
    const bounds = await electronApp.evaluate(({ BrowserWindow }) => {
      const [main] = BrowserWindow.getAllWindows();
      return {
        size: main?.getContentSize() ?? [0, 0],
        minimum: main?.getMinimumSize() ?? [0, 0],
      };
    });

    expect(bounds.minimum).toStrictEqual([1024, 700]);
    expect(bounds.size[0]).toBeGreaterThanOrEqual(1024);
    expect(bounds.size[1]).toBeGreaterThanOrEqual(1);
  });

  test("runs the renderer in an OS-level sandbox", async ({
    electronApp,
    appWindow,
  }) => {
    await appWindow.waitForLoadState("load");
    const pid = await electronApp.evaluate(({ BrowserWindow }) => {
      const [main] = BrowserWindow.getAllWindows();
      return main?.webContents.getOSProcessId() ?? 0;
    });
    expect(pid).toBeGreaterThan(0);

    if (process.platform === "linux") {
      // Electron reports `ProcessMetric.sandboxed` on macOS and Windows only.
      // Chromium's Linux sandbox moves the renderer into its own PID
      // namespace, so a namespace different from the test runner's (which
      // shares the app's) proves the sandbox is on.
      const [rendererNs, runnerNs] = await Promise.all([
        readlink(`/proc/${String(pid)}/ns/pid`),
        readlink("/proc/self/ns/pid"),
      ]);
      expect(rendererNs).not.toBe(runnerNs);
      return;
    }

    const sandboxed = await electronApp.evaluate(
      ({ app }, rendererPid) =>
        app.getAppMetrics().find((metric) => metric.pid === rendererPid)
          ?.sandboxed,
      pid
    );
    expect(sandboxed).toBe(true);
  });

  // contextBridge refuses to expose anything without context isolation, so a
  // present window.spendfold also proves contextIsolation is on.
  test("gives the page no Node.js access, only window.spendfold", async ({
    appWindow,
  }) => {
    const globals = await appWindow.evaluate(() => ({
      require: typeof Reflect.get(window, "require"),
      process: typeof Reflect.get(window, "process"),
      spendfold: typeof Reflect.get(window, "spendfold"),
      frozen: Object.isFrozen(Reflect.get(window, "spendfold")),
    }));

    expect(globals).toStrictEqual({
      require: "undefined",
      process: "undefined",
      spendfold: "object",
      frozen: true,
    });
  });

  test("enforces the Content-Security-Policy", async ({ appWindow }) => {
    // script-src 'self' must block inline scripts injected at runtime.
    const inlineRan = await appWindow.evaluate(() => {
      const script = document.createElement("script");
      script.textContent = "document.body.dataset.inlineRan = 'yes';";
      document.head.append(script);
      return document.body.dataset.inlineRan === "yes";
    });

    expect(inlineRan).toBe(false);
  });
});
