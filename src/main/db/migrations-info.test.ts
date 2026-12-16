import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { MIGRATIONS } from "../test/accounts.ts";
import { compareMigrations, readMigrationTags } from "./migrations-info.ts";

describe("readMigrationTags", () => {
  it("reads the project's migrations in order", () => {
    const tags = readMigrationTags(MIGRATIONS);
    expect(tags.length).toBeGreaterThanOrEqual(2);
    expect(tags[0]).toMatch(/^0000_/u);
    expect(tags[1]).toMatch(/^0001_/u);
  });

  it("orders by index and refuses a damaged journal", async () => {
    const dir = await mkdtemp(join(tmpdir(), "spendfold-journal-"));
    try {
      await mkdir(join(dir, "meta"));
      const journal = join(dir, "meta", "_journal.json");
      await writeFile(
        journal,
        JSON.stringify({
          entries: [
            { idx: 1, tag: "0001_b" },
            { idx: 0, tag: "0000_a" },
          ],
        })
      );
      expect(readMigrationTags(dir)).toStrictEqual(["0000_a", "0001_b"]);
      await writeFile(journal, JSON.stringify({ entries: [] }));
      expect(() => readMigrationTags(dir)).toThrow();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("compareMigrations", () => {
  const app = ["0000_a", "0001_b", "0002_c"];
  it.each([
    [["0000_a", "0001_b", "0002_c"], "same"],
    [["0000_a"], "older"],
    [["0000_a", "0001_b", "0002_c", "0003_d"], "newer"],
    [["0000_a", "0001_x"], "foreign"],
  ] as const)("%j is %s", (backup, fit) => {
    expect(compareMigrations(backup, app)).toBe(fit);
  });
});
