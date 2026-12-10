import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import packageJson from "../package.json" with { type: "json" };
import { expect, test } from "./fixtures/electron-app.ts";

import type { SpendfoldApi } from "../src/shared/ipc/api.ts";

// The renderer's global, typed for page.evaluate (the e2e project does not
// include the renderer's env.d.ts).
declare const window: { readonly spendfold: SpendfoldApi };

test.describe("typed IPC", () => {
  test("app:getInfo answers through window.spendfold", async ({
    appWindow,
  }) => {
    const result = await appWindow.evaluate(() =>
      window.spendfold.app.getInfo()
    );

    expect(result).toMatchObject({
      ok: true,
      data: {
        version: packageJson.version,
        env: "local",
        language: expect.any(String) as unknown,
      },
    });
  });

  test("the page is translated before its first frame", async ({
    appWindow,
  }) => {
    await expect(appWindow.locator("html")).toHaveAttribute(
      "lang",
      /^(en|es|fr|pt)$/u
    );
  });

  test("invalid input comes back as VALIDATION_FAILED", async ({
    appWindow,
  }) => {
    // Sends input the types forbid, as a compromised page could.
    const result = await appWindow.evaluate(
      () =>
        Reflect.apply(window.spendfold.log.write, undefined, [
          { level: "loud" },
        ]) as unknown
    );

    expect(result).toMatchObject({ ok: false, error: { code: "SPF-2001" } });
  });

  test("calls are logged as JSON lines in the data folder", async ({
    appWindow,
    dataDir,
  }) => {
    await appWindow.evaluate(() =>
      window.spendfold.log.write({ level: "warn", message: "from e2e" })
    );

    const logsDir = join(dataDir, "logs");
    await expect
      .poll(async () => {
        const files = (await readdir(logsDir)).filter((name) =>
          name.endsWith(".log")
        );
        const contents = await Promise.all(
          files.map((name) => readFile(join(logsDir, name), "utf8"))
        );
        return contents.join("");
      })
      .toContain('"message":"from e2e"');
  });
});
