import { randomBytes } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import Database from "better-sqlite3";
import { eq, getTableName } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MAX_AMOUNT_MINOR } from "../../shared/money.ts";
import { AppError } from "../lib/app-error.ts";
import { writeEncryptedCopy } from "./backup.ts";
import { classifyOpenError, openDatabase } from "./client.ts";
import {
  attachments,
  auditEvents,
  classes,
  expenses,
  families,
  users,
} from "./schema.ts";

import type { IDatabaseHandle } from "./client.ts";

// Integration tests on real SQLCipher files (MASTERPLAN section 7): the
// database is never mocked here.
const MIGRATIONS = join(import.meta.dirname, "../../../drizzle");
const NOW = "2026-12-10T12:00:00.000Z";
const PLAIN_HEADER = Buffer.from("SQLite format 3\0", "latin1");

let dir: string;
let key: Buffer;
const open: IDatabaseHandle[] = [];

function openAt(file: string, withKey = key): IDatabaseHandle {
  const handle = openDatabase({
    file,
    key: withKey,
    migrationsFolder: MIGRATIONS,
  });
  open.push(handle);
  return handle;
}

function seed(handle: IDatabaseHandle): { userId: number; classId: number } {
  const [user] = handle.db
    .insert(users)
    .values({
      username: "ana",
      displayName: "Ana",
      role: "ADMIN",
      createdAt: NOW,
      updatedAt: NOW,
    })
    .returning({ id: users.id })
    .all();
  const [family] = handle.db
    .insert(families)
    .values({ name: "Hogar", createdAt: NOW, updatedAt: NOW })
    .returning({ id: families.id })
    .all();
  const [klass] = handle.db
    .insert(classes)
    .values({
      familyId: family?.id ?? 0,
      name: "Alquiler",
      createdAt: NOW,
      updatedAt: NOW,
    })
    .returning({ id: classes.id })
    .all();
  return { userId: user?.id ?? 0, classId: klass?.id ?? 0 };
}

function expense(
  ids: { userId: number; classId: number },
  overrides: Partial<typeof expenses.$inferInsert> = {}
): typeof expenses.$inferInsert {
  return {
    classId: ids.classId,
    spentOn: "2026-12-01",
    amountMinor: 125_000,
    notes: "secret-note-text",
    createdBy: ids.userId,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "spendfold-db-"));
  key = randomBytes(32);
});

afterEach(async () => {
  for (const handle of open.splice(0)) {
    handle.close();
  }
  await rm(dir, { recursive: true, force: true });
});

describe("openDatabase", () => {
  it("creates an encrypted SQLCipher 4 file with no readable data", async () => {
    const file = join(dir, "spendfold.db");
    const handle = openAt(file);
    handle.db
      .insert(expenses)
      .values(expense(seed(handle)))
      .run();
    handle.close();

    const bytes = await readFile(file);
    expect(bytes.subarray(0, 16).equals(PLAIN_HEADER)).toBe(false);
    expect(bytes.includes("secret-note-text")).toBe(false);
    expect(bytes.includes("Alquiler")).toBe(false);
  });

  it("uses the SQLCipher 4 settings and the connection pragmas", () => {
    const { sqlite } = openAt(join(dir, "spendfold.db"));
    expect(sqlite.pragma("cipher", { simple: true })).toBe("sqlcipher");
    expect(sqlite.pragma("legacy", { simple: true })).toBe("4");
    expect(sqlite.pragma("foreign_keys", { simple: true })).toBe(1);
    expect(sqlite.pragma("journal_mode", { simple: true })).toBe("delete");
    expect(sqlite.pragma("secure_delete", { simple: true })).toBe(1);
    expect(sqlite.pragma("busy_timeout", { simple: true })).toBe(5000);
  });

  it("honours a custom busy timeout", () => {
    const handle = openDatabase({
      file: join(dir, "spendfold.db"),
      key,
      migrationsFolder: MIGRATIONS,
      busyTimeoutMs: 0,
    });
    open.push(handle);
    expect(handle.sqlite.pragma("busy_timeout", { simple: true })).toBe(0);
  });

  it("reopens with the same key and keeps the data", () => {
    const file = join(dir, "spendfold.db");
    const first = openAt(file);
    seed(first);
    first.close();

    const second = openAt(file);
    expect(
      second.db.select({ name: families.name }).from(families).all()
    ).toStrictEqual([{ name: "Hogar" }]);
  });

  it("refuses a wrong key with STORAGE_WRONG_KEY", () => {
    const file = join(dir, "spendfold.db");
    seed(openAt(file));
    open.splice(0).forEach((handle) => {
      handle.close();
    });

    const failure = (() => {
      try {
        openAt(file, randomBytes(32));
        return undefined;
      } catch (error) {
        return error;
      }
    })();
    expect(failure).toBeInstanceOf(AppError);
    expect(failure).toMatchObject({ code: "SPF-1002" });
  });

  it("refuses a plain SQLite file as a wrong key", () => {
    const file = join(dir, "plain.db");
    const plain = new Database(file);
    plain.exec("CREATE TABLE t (x)");
    plain.close();
    expect(() => openAt(file)).toThrow(
      expect.objectContaining({ code: "SPF-1002" }) as Error
    );
  });

  it("reports a file that cannot be opened as STORAGE_OPEN_FAILED", () => {
    expect(() => openAt(join(dir, "missing-folder", "spendfold.db"))).toThrow(
      expect.objectContaining({ code: "SPF-1001" }) as Error
    );
  });

  it("reports a locked file as STORAGE_BUSY at once with a 0 timeout", async () => {
    const file = join(dir, "locked.db");
    const holder = new Database(file);
    holder.pragma("cipher = 'sqlcipher'");
    holder.pragma("legacy = 4");
    holder.pragma(`key = "x'${key.toString("hex")}'"`);
    holder.exec("CREATE TABLE t (x)");
    holder.exec("BEGIN EXCLUSIVE");
    try {
      expect(() =>
        openDatabase({
          file,
          key,
          migrationsFolder: MIGRATIONS,
          busyTimeoutMs: 0,
        })
      ).toThrow(expect.objectContaining({ code: "SPF-1005" }) as Error);
    } finally {
      holder.exec("ROLLBACK");
      holder.close();
    }
    await rm(file, { force: true });
  });

  it("rejects a key that is not 32 bytes", () => {
    expect(() => openAt(join(dir, "x.db"), randomBytes(16))).toThrow(
      "The data key must be 32 bytes."
    );
  });

  it("reports a failed migration as STORAGE_MIGRATION_FAILED", async () => {
    const broken = join(dir, "broken-migrations");
    await rm(broken, { recursive: true, force: true });
    await writeFile(join(dir, "not-a-folder"), "");
    expect(() =>
      openDatabase({
        file: join(dir, "spendfold.db"),
        key,
        migrationsFolder: join(dir, "not-a-folder"),
      })
    ).toThrow(expect.objectContaining({ code: "SPF-1003" }) as Error);
  });

  it("applies migrations once, so reopening is a no-op", () => {
    const file = join(dir, "spendfold.db");
    openAt(file).close();
    const again = openAt(file);
    const applied = again.sqlite
      .prepare("SELECT count(*) AS n FROM __drizzle_migrations")
      .get() as { n: number };
    expect(applied.n).toBe(2);
  });

  it("upgrades a 0000 database to 0001 and keeps its classes", async () => {
    // Only the first migration, as a folder made before Phase 6 has it.
    const initial = join(dir, "initial-migrations");
    await mkdir(join(initial, "meta"), { recursive: true });
    await cp(
      join(MIGRATIONS, "0000_initial.sql"),
      join(initial, "0000_initial.sql")
    );
    const journal = JSON.parse(
      await readFile(join(MIGRATIONS, "meta/_journal.json"), "utf8")
    ) as { entries: unknown[] };
    await writeFile(
      join(initial, "meta/_journal.json"),
      JSON.stringify({ ...journal, entries: journal.entries.slice(0, 1) })
    );
    const file = join(dir, "spendfold.db");
    const old = openDatabase({ file, key, migrationsFolder: initial });
    seed(old);
    old.close();

    const upgraded = openAt(file);
    expect(
      upgraded.db.select({ name: classes.name }).from(classes).all()
    ).toStrictEqual([{ name: "Alquiler" }]);
    expect(upgraded.sqlite.pragma("foreign_key_check")).toStrictEqual([]);
    expect(() =>
      upgraded.db
        .insert(classes)
        .values({
          familyId: 1,
          name: "ALQUILER",
          createdAt: NOW,
          updatedAt: NOW,
        })
        .run()
    ).toThrow(/UNIQUE/u);
    expect(() =>
      upgraded.db
        .insert(classes)
        .values({
          familyId: 1,
          name: "x".repeat(81),
          createdAt: NOW,
          updatedAt: NOW,
        })
        .run()
    ).toThrow(/CHECK/u);
  });

  it("closes safely twice", () => {
    const handle = openAt(join(dir, "spendfold.db"));
    handle.close();
    expect(() => {
      handle.close();
    }).not.toThrow();
  });
});

describe("schema constraints (MASTERPLAN 4.3)", () => {
  let handle: IDatabaseHandle;
  let ids: { userId: number; classId: number };

  beforeEach(() => {
    handle = openAt(join(dir, "spendfold.db"));
    ids = seed(handle);
  });

  it("keeps family names unique without regard to case (D11)", () => {
    expect(() =>
      handle.db
        .insert(families)
        .values({ name: "HOGAR", createdAt: NOW, updatedAt: NOW })
        .run()
    ).toThrow(/UNIQUE/u);
  });

  it("keeps usernames and class names unique without regard to case", () => {
    expect(() =>
      handle.db
        .insert(users)
        .values({
          username: "ANA",
          displayName: "x",
          role: "VIEWER",
          createdAt: NOW,
          updatedAt: NOW,
        })
        .run()
    ).toThrow(/UNIQUE/u);
    expect(() =>
      handle.db
        .insert(classes)
        .values({
          familyId: 1,
          name: "alquiler",
          createdAt: NOW,
          updatedAt: NOW,
        })
        .run()
    ).toThrow(/UNIQUE/u);
  });

  it("restricts deleting a family that has classes (D10)", () => {
    expect(() => handle.db.delete(families).run()).toThrow(/FOREIGN KEY/u);
  });

  it("restricts deleting a class that has expenses", () => {
    handle.db.insert(expenses).values(expense(ids)).run();
    expect(() => handle.db.delete(classes).run()).toThrow(/FOREIGN KEY/u);
  });

  it.each([
    ["zero", { amountMinor: 0 }],
    ["negative", { amountMinor: -1 }],
    ["above 10^15", { amountMinor: MAX_AMOUNT_MINOR + 1 }],
    ["a non-ISO date", { spentOn: "10/12/2026" }],
    ["a long receipt number", { receiptNumber: "x".repeat(65) }],
    ["long notes", { notes: "x".repeat(1001) }],
    ["an unknown class", { classId: 999 }],
  ])("rejects an expense with %s", (_name, overrides) => {
    expect(() =>
      handle.db.insert(expenses).values(expense(ids, overrides)).run()
    ).toThrow(/CHECK|FOREIGN KEY/u);
  });

  it("accepts the extremes: 1 minor unit and 10^15", () => {
    handle.db
      .insert(expenses)
      .values([
        expense(ids, { amountMinor: 1 }),
        expense(ids, { amountMinor: MAX_AMOUNT_MINOR }),
      ])
      .run();
    expect(
      handle.db.select({ amount: expenses.amountMinor }).from(expenses).all()
    ).toStrictEqual([{ amount: 1 }, { amount: MAX_AMOUNT_MINOR }]);
  });

  it.each([
    ["an empty name", { name: "" }],
    ["a name over 80 characters", { name: "x".repeat(81) }],
    ["a description over 500 characters", { description: "x".repeat(501) }],
  ])("rejects a class with %s (migration 0001)", (_name, overrides) => {
    expect(() =>
      handle.db
        .insert(classes)
        .values({
          familyId: 1,
          name: "Luz",
          createdAt: NOW,
          updatedAt: NOW,
          ...overrides,
        })
        .run()
    ).toThrow(/CHECK/u);
  });

  it("rejects an unknown role and a family name over 80 characters", () => {
    expect(() =>
      handle.db
        .insert(users)
        .values({
          username: "x",
          displayName: "x",
          role: "OWNER" as "ADMIN",
          createdAt: NOW,
          updatedAt: NOW,
        })
        .run()
    ).toThrow(/CHECK/u);
    expect(() =>
      handle.db
        .insert(families)
        .values({ name: "x".repeat(81), createdAt: NOW, updatedAt: NOW })
        .run()
    ).toThrow(/CHECK/u);
  });

  it("stores attachments as BLOBs and deletes them with their expense", () => {
    const [row] = handle.db
      .insert(expenses)
      .values(expense(ids))
      .returning({ id: expenses.id })
      .all();
    const content = randomBytes(2048);
    handle.db
      .insert(attachments)
      .values({
        expenseId: row?.id ?? 0,
        fileName: "receipt.png",
        mimeType: "image/png",
        sizeBytes: content.length,
        sha256: "a".repeat(64),
        content,
        createdAt: NOW,
      })
      .run();

    const [stored] = handle.db
      .select({ content: attachments.content })
      .from(attachments)
      .all();
    expect(stored?.content.equals(content)).toBe(true);

    handle.db
      .delete(expenses)
      .where(eq(expenses.id, row?.id ?? 0))
      .run();
    expect(handle.db.select().from(attachments).all()).toHaveLength(0);
  });

  it("rejects an attachment type outside the allow-list", () => {
    const [row] = handle.db
      .insert(expenses)
      .values(expense(ids))
      .returning({ id: expenses.id })
      .all();
    expect(() =>
      handle.db
        .insert(attachments)
        .values({
          expenseId: row?.id ?? 0,
          fileName: "x.gif",
          mimeType: "image/gif",
          sizeBytes: 1,
          sha256: "a".repeat(64),
          content: Buffer.from([1]),
          createdAt: NOW,
        })
        .run()
    ).toThrow(/CHECK/u);
  });
});

describe("writeEncryptedCopy (ADR 0003)", () => {
  it("writes a copy that stays encrypted and opens with the same key", async () => {
    const handle = openAt(join(dir, "spendfold.db"));
    handle.db
      .insert(expenses)
      .values(expense(seed(handle)))
      .run();
    const copy = join(dir, "copy.db");

    writeEncryptedCopy(handle.db, copy);

    const bytes = await readFile(copy);
    expect(bytes.subarray(0, 16).equals(PLAIN_HEADER)).toBe(false);
    expect(bytes.includes("secret-note-text")).toBe(false);
    const reopened = openAt(copy);
    expect(
      reopened.db.select({ notes: expenses.notes }).from(expenses).all()
    ).toStrictEqual([{ notes: "secret-note-text" }]);
    expect(() => openAt(copy, randomBytes(32))).toThrow(
      expect.objectContaining({ code: "SPF-1002" }) as Error
    );
  });

  it("fails with STORAGE_BACKUP_FAILED instead of overwriting a file", async () => {
    const handle = openAt(join(dir, "spendfold.db"));
    const copy = join(dir, "exists.db");
    await writeFile(copy, "keep me");
    expect(() => {
      writeEncryptedCopy(handle.db, copy);
    }).toThrow(expect.objectContaining({ code: "SPF-1004" }) as Error);
    expect(await readFile(copy, "utf8")).toBe("keep me");
  });
});

describe("classifyOpenError", () => {
  it.each([
    [{ code: "SQLITE_NOTADB" }, "STORAGE_WRONG_KEY"],
    [{ code: "SQLITE_BUSY" }, "STORAGE_BUSY"],
    [{ code: "SQLITE_IOERR" }, "STORAGE_OPEN_FAILED"],
    [new Error("no code"), "STORAGE_OPEN_FAILED"],
    [undefined, "STORAGE_OPEN_FAILED"],
  ])("maps %j to %s", (error, expected) => {
    expect(classifyOpenError(error)).toBe(expected);
  });
});

describe("foreign keys (D10)", () => {
  it.each([
    [classes, "families", "restrict"],
    [expenses, "classes", "restrict"],
    [attachments, "expenses", "cascade"],
    [auditEvents, "users", "restrict"],
  ] as const)("%# references %s with ON DELETE %s", (table, target, action) => {
    const { foreignKeys } = getTableConfig(table);
    const matching = foreignKeys.filter(
      (key) => getTableName(key.reference().foreignTable) === target
    );
    expect(matching).toHaveLength(1);
    expect(matching[0]?.onDelete).toBe(action);
  });

  it("ties every expense to the user who created it", () => {
    const targets = getTableConfig(expenses).foreignKeys.map((key) =>
      getTableName(key.reference().foreignTable)
    );
    expect(targets.sort()).toStrictEqual(["classes", "users"]);
  });
});
