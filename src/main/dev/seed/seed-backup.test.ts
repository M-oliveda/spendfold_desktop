import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { count } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openDatabase } from "../../db/client.ts";
import { readMigrationTags } from "../../db/migrations-info.ts";
import {
  attachments,
  auditEvents,
  classes,
  expenses,
  families,
  users,
} from "../../db/schema.ts";
import { createAuthService } from "../../features/auth/service.ts";
import { createBackupService } from "../../features/backup/service.ts";
import { createFileSwap } from "../../features/backup/swap.ts";
import { readSettings } from "../../features/settings/repository.ts";
import { createLoginThrottle } from "../../session/login-throttle.ts";
import { createSessionStore } from "../../session/session-store.ts";
import { fakeClock, MIGRATIONS, TEST_KDF } from "../../test/accounts.ts";
import {
  SEED_AUTO_LOCK_MINUTES,
  SEED_REPORT_TITLE,
} from "./dataset/settings.ts";
import { runSeed } from "./run-seed.ts";

import type { AppDatabase } from "../../db/client.ts";
import type { IAuthService } from "../../features/auth/service.ts";

// The seeded folder through a backup and back (MASTERPLAN 8.1 and 7: the
// export → import round trip), at a small scale.
const PASSWORD = "seed password for tests";

let root: string;
let dataDir: string;
const clock = fakeClock();
const session = createSessionStore({ onLock: () => undefined });
const throttle = createLoginThrottle(clock);
let files: { databaseFile: string; keyringFile: string };
let auth: IAuthService;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "spendfold-seed-backup-"));
  dataDir = join(root, "seeded");
  await runSeed(
    {
      dataDir,
      password: PASSWORD,
      reset: false,
      currency: "EUR",
      anchor: "2026-12-02",
    },
    { clock, kdf: TEST_KDF, scale: 0.01 }
  );
  files = {
    databaseFile: join(dataDir, "spendfold.db"),
    keyringFile: join(dataDir, "keyring.json"),
  };
  auth = createAuthService({
    files,
    openStore: (key) =>
      openDatabase({
        file: files.databaseFile,
        key,
        migrationsFolder: MIGRATIONS,
      }),
    session,
    throttle,
    clock,
    kdf: TEST_KDF,
    onSignIn: () => undefined,
  });
  await auth.signIn({ username: "admin", password: PASSWORD });
});

afterAll(async () => {
  session.lock("manual");
  await rm(root, { recursive: true, force: true });
});

/** Rows per table, the audit log aside (the import adds to it). */
function counts(db: AppDatabase): Record<string, number> {
  const tables = { users, families, classes, expenses, attachments };
  return Object.fromEntries(
    Object.entries(tables).map(([name, table]) => [
      name,
      db.select({ rows: count() }).from(table).get()?.rows ?? 0,
    ])
  );
}

describe("seeded settings", () => {
  it("are written through the settings service", () => {
    expect(readSettings(session.db())).toMatchObject({
      currency: "EUR",
      reportTitle: SEED_REPORT_TITLE,
      autoLockMinutes: SEED_AUTO_LOCK_MINUTES,
    });
    expect(
      JSON.parse(readFileSync(join(dataDir, "preferences.json"), "utf8"))
    ).toMatchObject({ updateCheck: true, language: "en", theme: "system" });
  });
});

describe("backup round trip", () => {
  it("imports the exported seed back unchanged", async () => {
    const before = counts(session.db());
    const audit = session
      .db()
      .select({ rows: count() })
      .from(auditEvents)
      .get();
    const out = join(root, "out");
    await mkdir(out);
    let path = "";
    const backup = createBackupService({
      files: { ...files, dataDir },
      session,
      throttle,
      clock,
      appVersion: "0.1.0",
      migrations: readMigrationTags(MIGRATIONS),
      openDatabase: (file, key) =>
        openDatabase({ file, key, migrationsFolder: MIGRATIONS }),
      chooseSavePath: (name) => {
        path = join(out, name);
        return Promise.resolve(path);
      },
      chooseOpenPath: () => Promise.resolve(path),
      swap: createFileSwap({ dataDir }),
      onLocked: () => undefined,
      kdf: TEST_KDF,
    });

    await backup.exportBackup();
    const inspected = await backup.inspect();
    if (inspected.canceled) {
      throw new Error("The inspection was cancelled.");
    }
    await backup.importBackup({
      token: inspected.token,
      username: "admin",
      password: PASSWORD,
    });
    expect(session.user()).toBeUndefined();
    expect(existsSync(`${files.databaseFile}.previous`)).toBe(true);

    clock.advance(60_000);
    await auth.signIn({ username: "admin", password: PASSWORD });
    const db = session.db();
    expect(counts(db)).toStrictEqual(before);
    expect(before.expenses).toBeGreaterThan(0);
    expect(before.attachments).toBeGreaterThan(0);
    // The import and the new sign-in. The export is recorded after its
    // copy is written (a failed export leaves no event), so it stays in the
    // data the import replaced.
    expect(db.select({ rows: count() }).from(auditEvents).get()?.rows).toBe(
      (audit?.rows ?? 0) + 2
    );
    expect(readSettings(db).reportTitle).toBe(SEED_REPORT_TITLE);
  });
});
