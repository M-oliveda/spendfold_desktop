import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { asc, count, eq, max, min, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { detectMimeType } from "../../../shared/attachments.ts";
import { MAX_AMOUNT_MINOR } from "../../../shared/money.ts";
import { NOTES_MAX_LENGTH } from "../../../shared/schemas/expense.ts";
import { openDatabase } from "../../db/client.ts";
import {
  attachments,
  auditEvents,
  classes,
  expenses,
  users,
} from "../../db/schema.ts";
import { createAuthService } from "../../features/auth/service.ts";
import { createLoginThrottle } from "../../session/login-throttle.ts";
import { createSessionStore } from "../../session/session-store.ts";
import { fakeClock, MIGRATIONS, TEST_KDF } from "../../test/accounts.ts";
import { EXPENSES_WITH_ATTACHMENTS } from "./dataset/attachments.ts";
import { UNUSED_CLASS } from "./dataset/catalog.ts";
import {
  EXPENSES_PER_MONTH,
  generateExpenses,
  MONTHS,
  requireId,
} from "./dataset/expenses.ts";
import { createRandom } from "./random.ts";
import { runSeed } from "./run-seed.ts";

import type { AppDatabase } from "../../db/client.ts";
import type { ISessionStore } from "../../session/session-store.ts";

// The expenses and attachments steps on a real folder (MASTERPLAN 8.1
// "Tests"), at a small scale. The anchor is early in its month, so the
// fixed costs later in that month are not written yet.
const PASSWORD = "seed password for tests";
const ANCHOR = "2026-12-02";
const SCALE = 0.01;

let root: string;
const opened: ISessionStore[] = [];

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "spendfold-seed-expenses-"));
});

afterAll(async () => {
  for (const session of opened) {
    session.lock("manual");
  }
  await rm(root, { recursive: true, force: true });
});

/** Seeds `name` and returns its database, signed in as `admin`. */
async function seed(name: string, currency = "USD"): Promise<AppDatabase> {
  const dataDir = join(root, name);
  const clock = fakeClock();
  await runSeed(
    { dataDir, password: PASSWORD, reset: false, currency, anchor: ANCHOR },
    { clock, kdf: TEST_KDF, scale: SCALE }
  );
  const session = createSessionStore({ onLock: () => undefined });
  opened.push(session);
  const files = {
    databaseFile: join(dataDir, "spendfold.db"),
    keyringFile: join(dataDir, "keyring.json"),
  };
  await createAuthService({
    files,
    openStore: (key) =>
      openDatabase({
        file: files.databaseFile,
        key,
        migrationsFolder: MIGRATIONS,
      }),
    session,
    throttle: createLoginThrottle(clock),
    clock,
    kdf: TEST_KDF,
    onSignIn: () => undefined,
  }).signIn({ username: "admin", password: PASSWORD });
  return session.db();
}

/** A hash of every domain row, to compare two runs. */
function domainHash(db: AppDatabase): string {
  const rows = db
    .select({
      id: expenses.id,
      classId: expenses.classId,
      spentOn: expenses.spentOn,
      amountMinor: expenses.amountMinor,
      receiptNumber: expenses.receiptNumber,
      notes: expenses.notes,
      createdBy: expenses.createdBy,
    })
    .from(expenses)
    .orderBy(asc(expenses.id))
    .all();
  const files = db
    .select({
      expenseId: attachments.expenseId,
      sha256: attachments.sha256,
      fileName: attachments.fileName,
    })
    .from(attachments)
    .orderBy(asc(attachments.id))
    .all();
  return createHash("sha256")
    .update(JSON.stringify([rows, files]))
    .digest("hex");
}

describe("seed expenses and attachments", () => {
  let db: AppDatabase;

  beforeAll(async () => {
    db = await seed("usd");
  });

  it("covers 24 months up to the anchor, with the edge cases", () => {
    const [range] = db
      .select({
        first: min(expenses.spentOn),
        last: max(expenses.spentOn),
        total: count(),
      })
      .from(expenses)
      .all();
    expect(range).toMatchObject({ first: "2025-01-01", last: ANCHOR });
    const perMonth = Math.round(EXPENSES_PER_MONTH * SCALE);
    // Random rows, fixed costs, month ends, three edge rows, attachments.
    expect(range?.total).toBeGreaterThan(
      MONTHS * perMonth + EXPENSES_WITH_ATTACHMENTS
    );
    const amounts = db
      .select({
        low: min(expenses.amountMinor),
        high: max(expenses.amountMinor),
      })
      .from(expenses)
      .all();
    expect(amounts).toStrictEqual([{ low: 1, high: MAX_AMOUNT_MINOR }]);
    const longNotes = db
      .select({ total: count() })
      .from(expenses)
      .where(sql`length(${expenses.notes}) = ${NOTES_MAX_LENGTH}`)
      .all();
    expect(longNotes).toStrictEqual([{ total: 1 }]);
    // Rent (day 1) is in the anchor's month; the Internet bill (day 5) is not yet.
    const decemberFixed = db
      .select({ name: classes.name })
      .from(expenses)
      .innerJoin(classes, eq(expenses.classId, classes.id))
      .where(
        sql`${expenses.spentOn} >= '2026-12-01' AND ${classes.name} IN ('Rent', 'Internet')`
      )
      .all();
    expect(decemberFixed).toStrictEqual([{ name: "Rent" }]);
  });

  it("leaves the unused class unused and shares rows between admin and editor", () => {
    const unused = db
      .select({ total: count() })
      .from(expenses)
      .innerJoin(classes, eq(expenses.classId, classes.id))
      .where(eq(classes.name, UNUSED_CLASS))
      .all();
    expect(unused).toStrictEqual([{ total: 0 }]);
    const authors = db
      .selectDistinct({ username: users.username })
      .from(expenses)
      .innerJoin(users, eq(expenses.createdBy, users.id))
      .orderBy(asc(users.username))
      .all();
    expect(authors.map((row) => row.username)).toStrictEqual([
      "admin",
      "editor",
    ]);
  });

  it("attaches valid files, five to one expense, and audits those expenses only", () => {
    const files = db
      .select({
        expenseId: attachments.expenseId,
        content: attachments.content,
      })
      .from(attachments)
      .all();
    const perExpense = new Map<number, number>();
    for (const file of files) {
      expect(detectMimeType(file.content)).toBeDefined();
      perExpense.set(file.expenseId, (perExpense.get(file.expenseId) ?? 0) + 1);
    }
    expect(perExpense.size).toBe(EXPENSES_WITH_ATTACHMENTS);
    expect(Math.max(...perExpense.values())).toBe(5);
    const types = db
      .selectDistinct({ type: attachments.mimeType })
      .from(attachments)
      .all();
    expect(types.map((row) => row.type).sort()).toStrictEqual([
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    const audited = db
      .select({ total: count() })
      .from(auditEvents)
      .where(eq(auditEvents.entity, "expense"))
      .all();
    expect(audited).toStrictEqual([{ total: EXPENSES_WITH_ATTACHMENTS }]);
  });

  it("writes the same domain rows for the same anchor", async () => {
    expect(domainHash(await seed("again"))).toBe(domainHash(db));
  });

  it("stores whole units for a currency without decimals", async () => {
    const yen = await seed("jpy", "JPY");
    const [rent] = yen
      .select({ amount: expenses.amountMinor })
      .from(expenses)
      .innerJoin(classes, eq(expenses.classId, classes.id))
      .where(eq(classes.name, "Rent"))
      .limit(1)
      .all();
    expect(rent?.amount).toBe(1150);
  });
});

describe("generateExpenses", () => {
  it("refuses a catalog without the classes it uses", () => {
    const rows = generateExpenses(
      {
        anchor: ANCHOR,
        unit: 100,
        classIds: new Map(),
        authors: [1, 2],
        random: createRandom(1),
      },
      1
    );
    expect(() => rows.next()).toThrow("The seed data has no Rent");
    expect(requireId(new Map([["x", 4]]), "x")).toBe(4);
  });
});
