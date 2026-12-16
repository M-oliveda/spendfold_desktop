// `npm run check:electron` (MASTERPLAN 13): fails when the pinned Electron
// has left the three supported majors or a newer patch of its major is
// out, so security releases are noticed (weekly in scheduled.yml). Reads
// the public release list; the app itself never makes this request.
// Developer-only English output.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { electronSupportProblems } from "./lib/electron-support.ts";

import type { IElectronRelease } from "./lib/electron-support.ts";

const RELEASES_URL = "https://releases.electronjs.org/releases.json";

async function main(): Promise<number> {
  const manifest = JSON.parse(
    await readFile(join(import.meta.dirname, "../package.json"), "utf8")
  ) as { readonly devDependencies: Readonly<Record<string, string>> };
  const installed = manifest.devDependencies.electron ?? "";
  const response = await fetch(RELEASES_URL);
  if (!response.ok) {
    process.stderr.write(
      `check:electron could not read ${RELEASES_URL}: HTTP ${String(response.status)}\n`
    );
    return 1;
  }
  const releases = (await response.json()) as IElectronRelease[];
  const problems = electronSupportProblems(installed, releases);
  if (problems.length > 0) {
    process.stderr.write(`${problems.join("\n")}\n`);
    return 1;
  }
  process.stdout.write(
    `check:electron passed: Electron ${installed} is supported and current.\n`
  );
  return 0;
}

process.exitCode = await main();
