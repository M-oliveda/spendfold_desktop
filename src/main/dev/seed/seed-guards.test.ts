import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  prepareSeedTarget,
  RESET_COMMAND,
  SEED_MANIFEST,
  SEED_VERSION,
} from "./guards.ts";

import type { AppError } from "../../lib/app-error.ts";

// How the guard explains a refused folder that the seed built before
// (MASTERPLAN 8.1 guards), on real temporary folders.
let root: string;
let dir: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "spendfold-seed-guards-"));
  dir = join(root, "data");
  await mkdir(dir);
  await writeFile(join(dir, "spendfold.db"), "x");
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function refusal(): Promise<string> {
  try {
    await prepareSeedTarget(dir, false);
  } catch (error) {
    expect(error).toMatchObject({ code: "SPF-2001" });
    return String((error as AppError).params?.problem);
  }
  throw new Error("Expected a failure.");
}

describe("prepareSeedTarget without --reset", () => {
  it("names both versions when the folder was seeded by an older seed", async () => {
    await writeFile(
      join(dir, SEED_MANIFEST),
      JSON.stringify({ seedVersion: SEED_VERSION - 1 })
    );
    const problem = await refusal();
    expect(problem).toContain(
      `seed version ${String(SEED_VERSION - 1)}, but the current dataset is version ${String(SEED_VERSION)}`
    );
    expect(problem).toContain(RESET_COMMAND);
  });

  it.each([
    ["the current version", JSON.stringify({ seedVersion: SEED_VERSION })],
    ["a newer version", JSON.stringify({ seedVersion: SEED_VERSION + 1 })],
    ["no version", JSON.stringify({ counts: {} })],
    ["a version that is not a number", JSON.stringify({ seedVersion: "2" })],
    ["broken JSON", "{"],
  ])("gives the general message for a manifest with %s", async (_, text) => {
    await writeFile(join(dir, SEED_MANIFEST), text);
    const problem = await refusal();
    expect(problem).toContain("is not empty; pass --reset");
    expect(problem).toContain(RESET_COMMAND);
  });

  it("gives the general message when the manifest cannot be read", async () => {
    await mkdir(join(dir, SEED_MANIFEST));
    expect(await refusal()).toContain("is not empty; pass --reset");
  });

  it("gives the general message for a folder without a manifest", async () => {
    expect(await refusal()).toContain("is not empty; pass --reset");
  });

  it("spells the reset so npm passes it to the script", () => {
    expect(RESET_COMMAND).toBe("npm run db:seed -- --reset");
  });
});
