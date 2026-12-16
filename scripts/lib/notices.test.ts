import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  collectNotices,
  NOTICES_MODULE,
  thirdPartyNoticesPlugin,
} from "./notices.ts";

let root = "";

async function writePackage(
  path: string,
  files: Readonly<Record<string, string>>
): Promise<void> {
  await mkdir(join(root, path), { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    await writeFile(join(root, path, name), content);
  }
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "spendfold-notices-"));
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      packages: {
        "": { name: "spendfold" },
        "node_modules/zod": { version: "4.0.0", license: "MIT" },
        "node_modules/a/node_modules/zod": { version: "4.0.0", license: "MIT" },
        "node_modules/b/node_modules/zod": { version: "3.0.0", license: "MIT" },
        "node_modules/zod-old": { version: "1.0.0" },
        "node_modules/vitest": { version: "3.0.0", license: "MIT", dev: true },
        "node_modules/fsevents": { version: "2.0.0", devOptional: true },
        "node_modules/pdfjs-dist": {
          version: "5.0.0",
          license: "Apache-2.0",
          dev: true,
        },
        "node_modules/other-os": { version: "1.0.0", license: "MIT" },
        "node_modules/linked": { link: true },
      },
    })
  );
  await writePackage("node_modules/zod", { "LICENSE.md": " MIT text \n" });
  await writePackage("node_modules/a/node_modules/zod", { LICENSE: "dup" });
  await writePackage("node_modules/b/node_modules/zod", { LICENSE: "MIT 3" });
  await writePackage("node_modules/zod-old", { "index.js": "" });
  await writePackage("node_modules/vitest", { LICENSE: "MIT" });
  await writePackage("node_modules/pdfjs-dist", { COPYING: "Apache" });
  await writePackage("node_modules/linked", { "licence.txt": "ISC" });
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("collectNotices", () => {
  it("lists the installed shipped packages once each, sorted", async () => {
    expect(await collectNotices(root)).toStrictEqual([
      { name: "linked", version: "", license: "UNKNOWN", text: "ISC" },
      {
        name: "pdfjs-dist",
        version: "5.0.0",
        license: "Apache-2.0",
        text: "Apache",
      },
      { name: "zod", version: "3.0.0", license: "MIT", text: "MIT 3" },
      { name: "zod", version: "4.0.0", license: "MIT", text: "MIT text" },
      { name: "zod-old", version: "1.0.0", license: "UNKNOWN", text: null },
    ]);
  });

  it("leaves development packages out unless they are bundled", async () => {
    const names = (await collectNotices(root, [])).map((item) => item.name);
    expect(names).not.toContain("pdfjs-dist");
    expect(names).not.toContain("vitest");
  });
});

describe("thirdPartyNoticesPlugin", () => {
  it("fills the notices module and leaves every other module alone", async () => {
    const plugin = thirdPartyNoticesPlugin(root);
    // Vite calls the hook with its own context, which this hook never uses.
    const load: unknown = plugin.load;
    if (typeof load !== "function") {
      throw new TypeError("load is a function");
    }
    const call = async (id: string): Promise<unknown> => {
      const code: unknown = await Reflect.apply(load, {}, [id]);
      return code;
    };
    expect(await call(join(root, "src/main/index.ts"))).toBeUndefined();
    const code = await call(join(root, NOTICES_MODULE));
    expect(code).toMatch(/^export const THIRD_PARTY_NOTICES = \[/u);
    expect(code).toContain('"name":"zod"');
  });
});
