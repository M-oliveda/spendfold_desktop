import { existsSync, readFileSync, renameSync as renameReal } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createFileSwap,
  IMPORT_JOURNAL,
  IMPORT_STAGING,
  PREVIOUS_SUFFIX,
} from "./swap.ts";

import type { ISwapFile } from "./swap.ts";

let dir: string;
let files: ISwapFile[];

function text(path: string): string {
  return readFileSync(path, "utf8");
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "spendfold-swap-"));
  const staging = join(dir, IMPORT_STAGING, "token");
  await mkdir(staging, { recursive: true });
  files = ["spendfold.db", "keyring.json"].map((name) => ({
    live: join(dir, name),
    staged: join(staging, name),
  }));
  for (const file of files) {
    await writeFile(file.live, `old ${file.live}`);
    await writeFile(file.staged, `new ${file.live}`);
  }
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("run", () => {
  it("swaps the files in, keeps one generation of the old ones", async () => {
    for (const file of files) {
      await writeFile(`${file.live}${PREVIOUS_SUFFIX}`, "older import");
    }
    createFileSwap({ dataDir: dir }).run(files);
    for (const file of files) {
      expect(text(file.live)).toBe(`new ${file.live}`);
      expect(text(`${file.live}${PREVIOUS_SUFFIX}`)).toBe(`old ${file.live}`);
      expect(existsSync(file.staged)).toBe(false);
    }
    expect(existsSync(join(dir, IMPORT_JOURNAL))).toBe(false);
  });

  // Every rename can fail: the live files must come back each time.
  it.each([0, 1, 2, 3])(
    "restores the old files when rename %i fails",
    (failing) => {
      let count = 0;
      const rename = vi.fn((from: string, to: string) => {
        if (count === failing) {
          count += 1;
          throw new Error("disk full");
        }
        count += 1;
        renameReal(from, to);
      });
      expect(() => {
        createFileSwap({ dataDir: dir, rename }).run(files);
      }).toThrow("disk full");
      for (const file of files) {
        expect(text(file.live)).toBe(`old ${file.live}`);
        expect(existsSync(`${file.live}${PREVIOUS_SUFFIX}`)).toBe(false);
      }
      expect(existsSync(join(dir, IMPORT_JOURNAL))).toBe(false);
    }
  );
});

describe("recover", () => {
  it("does nothing without a journal, but clears staged backups", () => {
    expect(createFileSwap({ dataDir: dir }).recover()).toBe(false);
    expect(existsSync(join(dir, IMPORT_STAGING))).toBe(false);
    for (const file of files) {
      expect(text(file.live)).toBe(`old ${file.live}`);
    }
  });

  it("rolls back an import a crash interrupted", async () => {
    // The crash came after both renames to *.previous and one swap-in.
    await writeFile(
      join(dir, IMPORT_JOURNAL),
      JSON.stringify({ version: 1, files })
    );
    const [database] = files;
    for (const file of files) {
      renameReal(file.live, `${file.live}${PREVIOUS_SUFFIX}`);
    }
    if (database !== undefined) {
      renameReal(database.staged, database.live);
    }
    expect(createFileSwap({ dataDir: dir }).recover()).toBe(true);
    for (const file of files) {
      expect(text(file.live)).toBe(`old ${file.live}`);
    }
    expect(existsSync(join(dir, IMPORT_JOURNAL))).toBe(false);
    // Running it again changes nothing.
    expect(createFileSwap({ dataDir: dir }).recover()).toBe(false);
  });
});
