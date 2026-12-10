import { readlink } from "node:fs/promises";

import { expect, test } from "./fixtures/electron-app.ts";

test.describe("blank secure window", () => {
  test("opens the renderer from app://spendfold/", async ({ appWindow }) => {
    await expect(appWindow).toHaveURL(/^app:\/\/spendfold\/index\.html/);
    await expect(appWindow).toHaveTitle("Spendfold");
    await expect(appWindow.getByRole("main")).toBeAttached();
  });

  // MASTERPLAN 4.6: the minimum is the content area, frame excluded.
  test("opens with a content area of the minimum size or larger", async ({
    electronApp,
    appWindow,
  }) => {
    await appWindow.waitForLoadState("load");
    const size = await electronApp.evaluate(({ BrowserWindow }) => {
      const [main] = BrowserWindow.getAllWindows();
      return main?.getContentSize() ?? [0, 0];
    });

    expect(size[0]).toBeGreaterThanOrEqual(1024);
    expect(size[1]).toBeGreaterThanOrEqual(700);
  });

  test("keeps the content area at the minimum size when shrunk", async ({
    electronApp,
    appWindow,
  }) => {
    await appWindow.waitForLoadState("load");
    const size = await electronApp.evaluate(({ BrowserWindow }) => {
      const [main] = BrowserWindow.getAllWindows();
      main?.setContentSize(800, 600);
      return main?.getContentSize() ?? [0, 0];
    });

    expect(size[0]).toBeGreaterThanOrEqual(1024);
    expect(size[1]).toBeGreaterThanOrEqual(700);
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
