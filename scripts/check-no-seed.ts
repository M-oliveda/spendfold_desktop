// `npm run check:no-seed [-- <app.asar>]` (MASTERPLAN 8.1): fails when the
// electron-vite output (out/) or, when given, a packaged app.asar contains
// development seed code. ESLint already keeps the app from importing
// src/main/dev; this proves it on what is actually built and shipped.
// Developer-only English output.
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

import { extractFile, listPackage } from "@electron/asar";

import { findSeedMarkers } from "./lib/smoke.ts";

import type { IScannedFile } from "./lib/smoke.ts";

const ROOT = join(import.meta.dirname, "..");

async function scanFolder(dir: string): Promise<IScannedFile[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const path = join(entry.parentPath, entry.name);
        return {
          path: relative(ROOT, path),
          content: await readFile(path, "latin1"),
        };
      })
  );
}

function scanAsar(archive: string): IScannedFile[] {
  return listPackage(archive, { isPack: false })
    .filter((path) => !path.includes("node_modules"))
    .flatMap((path) => {
      try {
        return [
          {
            path: `${archive}:${path}`,
            content: extractFile(archive, path.replace(/^[/\\]/, "")).toString(
              "latin1"
            ),
          },
        ];
      } catch {
        // A folder, or a file unpacked beside the archive.
        return [];
      }
    });
}

try {
  const files = await scanFolder(join(ROOT, "out"));
  const archive = process.argv[2];
  if (archive !== undefined) {
    files.push(...scanAsar(archive));
  }
  const hits = findSeedMarkers(files);
  if (hits.length > 0) {
    process.stderr.write(`Seed code found in the build:\n${hits.join("\n")}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write(
      `check:no-seed passed: ${String(files.length)} files contain no seed code.\n`
    );
  }
} catch (error) {
  process.stderr.write(
    `check:no-seed failed: ${error instanceof Error ? error.message : String(error)}\n`
  );
  process.exitCode = 1;
}
