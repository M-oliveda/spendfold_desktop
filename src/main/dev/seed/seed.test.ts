import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "../../lib/app-error.ts";
import { seedUsers } from "./dataset/users.ts";
import {
  clearSeedTarget,
  isProtectedPath,
  prepareSeedTarget,
  RESETTABLE_ENTRIES,
  SEED_MANIFEST,
  SEED_VERSION,
} from "./guards.ts";
import { parseSeedOptions } from "./options.ts";
import { createRandom } from "./random.ts";
import { DATASET_STEPS, runSeed } from "./run-seed.ts";

import type { ISeedOptions } from "./options.ts";

// Integration tests on real temporary folders (MASTERPLAN 8.1 "Tests").
const PASSWORD = "correct horse battery staple";
const CLOCK = { now: () => new Date(2026, 11, 10, 9, 30) };
// The seed's framework without the dataset (seed-users.test.ts covers it).
const NO_DATA = { clock: CLOCK, steps: [] };

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "spendfold-seed-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function problemOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "SPF-2001" });
    return String((error as AppError).params?.problem);
  }
  throw new Error("Expected a failure.");
}

async function problemOfAsync(action: () => Promise<unknown>): Promise<string> {
  try {
    await action();
  } catch (error) {
    expect(error).toMatchObject({ code: "SPF-2001" });
    return String((error as AppError).params?.problem);
  }
  throw new Error("Expected a failure.");
}

describe("parseSeedOptions", () => {
  const env = {
    SPENDFOLD_DATA_DIR: "/tmp/seed",
    SPENDFOLD_SEED_PASSWORD: PASSWORD,
  };

  it("uses USD, today's local date and no reset by default", () => {
    expect(parseSeedOptions([], env, CLOCK)).toStrictEqual({
      dataDir: "/tmp/seed",
      password: PASSWORD,
      reset: false,
      currency: "USD",
      anchor: "2026-12-10",
    });
  });

  it("reads every option", () => {
    expect(
      parseSeedOptions(
        ["--reset", "--currency", "JPY", "--anchor=2025-06-30"],
        env,
        CLOCK
      )
    ).toMatchObject({ reset: true, currency: "JPY", anchor: "2025-06-30" });
  });

  it.each([
    [["--profile", "small"], "--profile"],
    [["extra"], "extra"],
    [["--reset=yes"], "--reset"],
  ])("refuses the arguments %j", (argv, mention) => {
    expect(problemOf(() => parseSeedOptions(argv, env, CLOCK))).toContain(
      mention
    );
  });

  it.each([
    [
      { ...env, SPENDFOLD_DATA_DIR: undefined },
      "SPENDFOLD_DATA_DIR is required",
    ],
    [
      { ...env, SPENDFOLD_DATA_DIR: "relative/dir" },
      "must be an absolute path",
    ],
    [
      { ...env, SPENDFOLD_SEED_PASSWORD: undefined },
      "SPENDFOLD_SEED_PASSWORD is required",
    ],
    [
      { ...env, SPENDFOLD_SEED_PASSWORD: "" },
      "SPENDFOLD_SEED_PASSWORD is required",
    ],
    [
      { ...env, SPENDFOLD_SEED_PASSWORD: "too short" },
      "SPENDFOLD_SEED_PASSWORD must have 12 to 256 characters",
    ],
  ])("refuses a bad environment (%#)", (badEnv, message) => {
    expect(problemOf(() => parseSeedOptions([], badEnv, CLOCK))).toContain(
      message
    );
  });

  it.each([
    [["--currency", "XYZ"], "currency"],
    [["--anchor", "2026-02-30"], "anchor"],
  ])("refuses the bad value %j", (argv, field) => {
    const problem = problemOf(() => parseSeedOptions(argv, env, CLOCK));
    expect(problem).toContain(field);
    expect(problem).not.toContain(PASSWORD);
  });
});

describe("createRandom", () => {
  it("repeats the same sequence for the same seed", () => {
    const a = createRandom(42);
    const b = createRandom(42);
    const first = Array.from({ length: 5 }, () => a.next());
    expect(Array.from({ length: 5 }, () => b.next())).toStrictEqual(first);
    expect(createRandom(43).next()).not.toBe(first[0]);
  });

  it("keeps numbers in range", () => {
    const random = createRandom(7);
    for (let index = 0; index < 1000; index += 1) {
      const value = random.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      const int = random.int(3, 5);
      expect([3, 4, 5]).toContain(int);
    }
  });

  it("picks items, and follows weights", () => {
    const random = createRandom(1);
    expect(["a", "b"]).toContain(random.pick(["a", "b"]));
    const counts = { rare: 0, common: 0 };
    for (let index = 0; index < 1000; index += 1) {
      const item = random.weighted([
        ["rare", 1],
        ["common", 9],
      ] as const);
      counts[item] += 1;
    }
    expect(counts.common).toBeGreaterThan(counts.rare * 4);
  });

  it("refuses an empty list or no positive weight", () => {
    const random = createRandom(1);
    expect(() => random.pick([])).toThrow("non-empty list");
    expect(() => random.weighted([["x", 0]])).toThrow("positive weight");
  });
});

describe("isProtectedPath", () => {
  it.each([
    [["Users", "ana", "Documents", "Spendfold"], true],
    [["Users", "ana", "Documents", "Spendfold", "sub"], true],
    [["Users", "ana", "OneDrive", "documents", "spendfold-dev"], true],
    [["Users", "ana", "Library", "Application Support", "Spendfold Dev"], true],
    [
      ["Users", "ana", "AppData", "Roaming", "Spendfold", "Spendfold-local"],
      true,
    ],
    [["home", "ana", ".config", "spendfold"], true],
    [["Users", "ana", "src", "spendfold_desktop", ".local-data"], false],
    [["tmp", "spendfold-seed-1234"], false],
    [["Users", "ana", "Documents", "spendfolder"], false],
    [["Spendfold"], false],
  ])("%j → %s", (parts, expected) => {
    expect(isProtectedPath(join(sep, ...parts))).toBe(expected);
  });
});

describe("prepareSeedTarget", () => {
  it("accepts a missing folder and an empty one", async () => {
    await expect(
      prepareSeedTarget(join(root, "new"), false)
    ).resolves.toMatchObject({
      exists: false,
      resetEntries: [],
    });
    await mkdir(join(root, "empty"));
    await expect(
      prepareSeedTarget(join(root, "empty"), false)
    ).resolves.toMatchObject({
      exists: true,
      resetEntries: [],
    });
  });

  it("refuses a real data folder, also through a symbolic link", async () => {
    const real = join(root, "Documents", "Spendfold-dev");
    await mkdir(real, { recursive: true });
    await symlink(real, join(root, "innocent"));
    for (const path of [real, join(root, "innocent")]) {
      expect(
        await problemOfAsync(() => prepareSeedTarget(path, true))
      ).toContain("real Spendfold data folder");
    }
  });

  it("refuses a missing parent and a file", async () => {
    expect(
      await problemOfAsync(() => prepareSeedTarget(join(root, "a", "b"), false))
    ).toContain("parent folder");
    await writeFile(join(root, "file"), "");
    expect(
      await problemOfAsync(() => prepareSeedTarget(join(root, "file"), false))
    ).toContain("not a folder");
    // A path through a file fails with ENOTDIR, not ENOENT.
    expect(
      await problemOfAsync(() =>
        prepareSeedTarget(join(root, "file", "child"), false)
      )
    ).toContain("parent folder");
  });

  it("refuses a non-empty folder without --reset", async () => {
    await mkdir(join(root, "data"));
    await writeFile(join(root, "data", "notes.txt"), "mine");
    expect(
      await problemOfAsync(() => prepareSeedTarget(join(root, "data"), false))
    ).toContain("pass --reset");
  });

  it("refuses --reset on a folder the seed did not create", async () => {
    await mkdir(join(root, "data"));
    await writeFile(join(root, "data", "spendfold.db"), "x");
    expect(
      await problemOfAsync(() => prepareSeedTarget(join(root, "data"), true))
    ).toContain("not created by the seed");
  });

  it("refuses --reset when unknown files are present, naming them", async () => {
    await mkdir(join(root, "data"));
    await writeFile(join(root, "data", SEED_MANIFEST), "{}");
    await writeFile(join(root, "data", "tax-2026.pdf"), "x");
    expect(
      await problemOfAsync(() => prepareSeedTarget(join(root, "data"), true))
    ).toContain("tax-2026.pdf");
  });

  it("lists the resettable entries without deleting anything", async () => {
    const dir = join(root, "data");
    await mkdir(join(dir, "logs"), { recursive: true });
    await writeFile(join(dir, SEED_MANIFEST), "{}");
    await writeFile(join(dir, "spendfold.db"), "x");
    const target = await prepareSeedTarget(dir, true);
    expect([...target.resetEntries].sort()).toStrictEqual(
      ["logs", SEED_MANIFEST, "spendfold.db"].sort()
    );
    expect((await readdir(dir)).length).toBe(3);
  });

  it("passes on unexpected file-system errors", async () => {
    const dir = join(root, "locked");
    await mkdir(dir);
    await chmod(dir, 0o000);
    try {
      await expect(prepareSeedTarget(dir, false)).rejects.toMatchObject({
        code: "EACCES",
      });
    } finally {
      await chmod(dir, 0o700);
    }
  });

  it("only lets --reset delete what the app and the seed create", () => {
    expect(RESETTABLE_ENTRIES).toStrictEqual([
      "spendfold.db",
      "keyring.json",
      "preferences.json",
      "seed-manifest.json",
      "logs",
      "electron-profile",
      "spendfold.db.previous",
      "keyring.json.previous",
      ".import",
      "import-journal.json",
    ]);
  });
});

describe("clearSeedTarget", () => {
  it("deletes the listed entries and the folder", async () => {
    const dir = join(root, "data");
    await mkdir(join(dir, "logs"), { recursive: true });
    await writeFile(join(dir, SEED_MANIFEST), "{}");
    await clearSeedTarget({
      dir,
      exists: true,
      resetEntries: ["logs", SEED_MANIFEST],
    });
    await expect(readdir(dir)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("does nothing for a folder that does not exist", async () => {
    await expect(
      clearSeedTarget({
        dir: join(root, "none"),
        exists: false,
        resetEntries: [],
      })
    ).resolves.toBeUndefined();
  });
});

describe("runSeed", () => {
  function options(overrides: Partial<ISeedOptions> = {}): ISeedOptions {
    return {
      dataDir: join(root, "data"),
      password: PASSWORD,
      reset: false,
      currency: "USD",
      anchor: "2026-12-10",
      ...overrides,
    };
  }

  async function readJson(path: string): Promise<unknown> {
    return JSON.parse(await readFile(path, "utf8")) as unknown;
  }

  it("starts the dataset with the users step", () => {
    expect(DATASET_STEPS[0]).toBe(seedUsers);
  });

  it("builds the folder with preferences, a manifest and logs", async () => {
    const summary = await runSeed(options(), NO_DATA);
    const dir = join(root, "data");

    // The seed reports the real path (macOS: /var is /private/var).
    expect(summary).toMatchObject({
      dataDir: await realpath(dir),
      anchor: "2026-12-10",
      currency: "USD",
      counts: {},
    });
    expect((await readdir(dir)).sort()).toStrictEqual(
      ["logs", "preferences.json", SEED_MANIFEST].sort()
    );
    expect(await readJson(join(dir, "preferences.json"))).toStrictEqual({
      language: "en",
      theme: "system",
      updateCheck: true,
      sidebarCollapsed: false,
    });
    expect(await readJson(join(dir, SEED_MANIFEST))).toStrictEqual({
      seedVersion: SEED_VERSION,
      anchor: "2026-12-10",
      currency: "USD",
      createdAt: CLOCK.now().toISOString(),
      counts: {},
    });
    // Nothing is left next to the folder.
    expect(await readdir(root)).toStrictEqual(["data"]);
  });

  it("writes no secret to the folder or the summary", async () => {
    const summary = await runSeed(options(), NO_DATA);
    const dir = join(root, "data");
    const logs = await readdir(join(dir, "logs"));
    const contents = await Promise.all([
      readFile(join(dir, SEED_MANIFEST), "utf8"),
      readFile(join(dir, "preferences.json"), "utf8"),
      ...logs.map((name) => readFile(join(dir, "logs", name), "utf8")),
    ]);
    expect([JSON.stringify(summary), ...contents].join("")).not.toContain(
      PASSWORD
    );
  });

  it("runs the dataset steps and records their counts", async () => {
    const summary = await runSeed(options({ currency: "JPY" }), {
      ...NO_DATA,
      steps: [
        (context) => {
          context.count("families", 8);
          context.count("families", 1);
          context.logger.info("step ran");
          return Promise.resolve();
        },
      ],
    });
    expect(summary.counts).toStrictEqual({ families: 9 });
    expect(await readJson(join(root, "data", SEED_MANIFEST))).toMatchObject({
      currency: "JPY",
      counts: { families: 9 },
    });
  });

  it("seeds into an existing empty folder", async () => {
    await mkdir(join(root, "data"));
    await runSeed(options(), NO_DATA);
    expect(await readdir(join(root, "data"))).toContain(SEED_MANIFEST);
  });

  it("rebuilds a seeded folder with --reset", async () => {
    await runSeed(options(), NO_DATA);
    await writeFile(join(root, "data", "spendfold.db"), "old");
    await runSeed(options({ reset: true, anchor: "2026-01-31" }), {
      ...NO_DATA,
    });
    const files = await readdir(join(root, "data"));
    expect(files).not.toContain("spendfold.db");
    expect(await readJson(join(root, "data", SEED_MANIFEST))).toMatchObject({
      anchor: "2026-01-31",
    });
  });

  it("keeps the old folder and removes the half-built one when a step fails", async () => {
    await runSeed(options(), NO_DATA);
    await writeFile(join(root, "data", "spendfold.db"), "old");
    const failure = new Error("step failed");

    await expect(
      runSeed(options({ reset: true }), {
        ...NO_DATA,
        steps: [() => Promise.reject(failure)],
      })
    ).rejects.toBe(failure);

    expect(await readdir(root)).toStrictEqual(["data"]);
    expect(await readFile(join(root, "data", "spendfold.db"), "utf8")).toBe(
      "old"
    );
  });

  it("retries a rename that Windows reports as busy", async () => {
    const realRename = (await import("node:fs/promises")).rename;
    const rename = vi
      .fn<(from: string, to: string) => Promise<void>>()
      .mockRejectedValueOnce(
        Object.assign(new Error("busy"), { code: "EPERM" })
      )
      .mockRejectedValueOnce(
        Object.assign(new Error("busy"), { code: "EBUSY" })
      )
      .mockImplementation(realRename);
    const sleep = vi.fn(() => Promise.resolve());

    await runSeed(options(), { ...NO_DATA, rename, sleep });

    expect(rename).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toStrictEqual([[100], [200]]);
    expect(await readdir(join(root, "data"))).toContain(SEED_MANIFEST);
  });

  it("waits with a real timer by default", async () => {
    const realRename = (await import("node:fs/promises")).rename;
    const rename = vi
      .fn<(from: string, to: string) => Promise<void>>()
      .mockRejectedValueOnce(
        Object.assign(new Error("busy"), { code: "EACCES" })
      )
      .mockImplementation(realRename);
    await runSeed(options(), { ...NO_DATA, rename });
    expect(rename).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["a lasting lock", "EPERM", 5],
    ["another error", "ENOSPC", 1],
    ["an error without a code", undefined, 1],
  ])("gives up on %s and cleans up", async (_name, code, attempts) => {
    const failure = Object.assign(new Error("rename failed"), { code });
    const rename = vi.fn(() => Promise.reject(failure));
    await expect(
      runSeed(options(), {
        ...NO_DATA,
        rename,
        sleep: () => Promise.resolve(),
      })
    ).rejects.toBe(failure);
    expect(rename).toHaveBeenCalledTimes(attempts);
    expect(await readdir(root)).toStrictEqual([]);
  });
});
