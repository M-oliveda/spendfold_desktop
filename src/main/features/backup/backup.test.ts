import { existsSync, readdirSync } from "node:fs";
import {
  copyFile,
  mkdir,
  mkdtemp,
  open,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  BACKUP_ENTRY_NAMES,
  backupManifestSchema,
} from "../../../shared/schemas/backup.ts";
import { readKeyring, sealEntry, userAad } from "../../crypto/keyring.ts";
import { openDatabase } from "../../db/client.ts";
import { readMigrationTags } from "../../db/migrations-info.ts";
import { AppError } from "../../lib/app-error.ts";
import {
  ADMIN,
  createWorld,
  MIGRATIONS,
  openStoreOf,
  setUpWorld,
  TEST_KDF,
} from "../../test/accounts.ts";
import { CALL_CONTEXT } from "../../test/catalog.ts";
import { listAuditEvents, recordAudit } from "../audit/repository.ts";
import { createAuthService } from "../auth/service.ts";
import { createSetupService } from "../setup/service.ts";
import { findUserByUsername } from "../users/repository.ts";
import { createUsersService } from "../users/service.ts";
import {
  digestBytes,
  digestFile,
  readStoredZip,
  writeStoredZip,
  ZIP_MAX_BYTES,
} from "./bundle.ts";
import { createBackupHandlers } from "./handlers.ts";
import { buildManifest, checkBackup, parseManifest } from "./manifest.ts";
import { BACKUP_FILE_TYPE, createBackupService } from "./service.ts";
import { createFileSwap, IMPORT_STAGING, PREVIOUS_SUFFIX } from "./swap.ts";

import type { LockReason } from "../../../shared/schemas/auth.ts";
import type { ITestWorld } from "../../test/accounts.ts";
import type { IReadEntry } from "./bundle.ts";
import type { IBackupService, IBackupServiceDeps } from "./service.ts";
import type { IFileSwap } from "./swap.ts";

// Integration tests on real encrypted data folders (MASTERPLAN 7): export,
// inspect and import, with each failure the import must survive.

const APP_MIGRATIONS = readMigrationTags(MIGRATIONS);
const TEMPORARY = "temporary password 1";

let world: ITestWorld;
let out: string;
let locked: LockReason[];
let backupPath: string;

function serviceFor(
  target: ITestWorld,
  overrides: Partial<IBackupServiceDeps> = {},
  withKdf = true
): IBackupService {
  return createBackupService({
    files: { ...target.files, dataDir: target.dir },
    session: target.session,
    throttle: target.throttle,
    clock: target.clock,
    appVersion: "1.2.3",
    migrations: APP_MIGRATIONS,
    openDatabase: (file, key) =>
      openDatabase({ file, key, migrationsFolder: MIGRATIONS }),
    chooseSavePath: (name) => Promise.resolve(join(out, name)),
    chooseOpenPath: () => Promise.resolve(backupPath),
    swap: createFileSwap({ dataDir: target.dir }),
    onLocked: (reason) => {
      locked.push(reason);
    },
    ...(withKdf ? { kdf: TEST_KDF } : {}),
    ...overrides,
  });
}

/** Adds an account to the signed-in folder. */
async function addUser(
  target: ITestWorld,
  username: string,
  role: "ADMIN" | "EDITOR" = "EDITOR"
): Promise<void> {
  await createUsersService({
    keyringFile: target.files.keyringFile,
    session: target.session,
    throttle: target.throttle,
    clock: target.clock,
    kdf: TEST_KDF,
  }).create({
    username,
    displayName: username,
    role,
    temporaryPassword: TEMPORARY,
  });
}

/** Exports `world` and returns the backup's path. */
async function exportBackup(service = serviceFor(world)): Promise<string> {
  expect(await service.exportBackup()).toStrictEqual({ saved: true });
  return join(out, "Spendfold-backup-2026-12-14.spendfold");
}

/** The parts of a backup, read back, to build a changed one. */
async function partsOf(path: string): Promise<{
  manifest: ReturnType<typeof parseManifest>;
  database: Buffer;
  keyring: Buffer;
}> {
  const folder = await mkdtemp(join(tmpdir(), "spendfold-parts-"));
  try {
    const entries = await readStoredZip({
      source: path,
      limits: {
        [BACKUP_ENTRY_NAMES.manifest]: 1e6,
        [BACKUP_ENTRY_NAMES.database]: 1e9,
        [BACKUP_ENTRY_NAMES.keyring]: 1e6,
      },
      onDisk: [BACKUP_ENTRY_NAMES.database],
      tooLargeIsSize: [],
      folder,
    });
    return {
      manifest: parseManifest(entries[BACKUP_ENTRY_NAMES.manifest].bytes),
      database: await readFile(entries[BACKUP_ENTRY_NAMES.database].file),
      keyring: entries[BACKUP_ENTRY_NAMES.keyring].bytes,
    };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/** Writes a backup from parts; `manifest` overrides what is recorded. */
async function craft(
  name: string,
  parts: { database: Buffer; keyring: Buffer; migrations?: string[] },
  manifest?: Buffer
): Promise<string> {
  const path = join(out, name);
  const recorded =
    manifest ??
    buildManifest({
      appVersion: "1.2.3",
      createdAt: "2026-12-14T10:00:00.000Z",
      migrations: parts.migrations ?? APP_MIGRATIONS,
      database: digestBytes(parts.database),
      keyring: digestBytes(parts.keyring),
    });
  await writeStoredZip(
    path,
    [
      {
        name: BACKUP_ENTRY_NAMES.manifest,
        digest: digestBytes(recorded),
        source: recorded,
      },
      {
        name: BACKUP_ENTRY_NAMES.database,
        digest: digestBytes(parts.database),
        source: parts.database,
      },
      {
        name: BACKUP_ENTRY_NAMES.keyring,
        digest: digestBytes(parts.keyring),
        source: parts.keyring,
      },
    ],
    new Date()
  );
  return path;
}

/** Inspects `path` and returns the staged token. */
async function stage(service: IBackupService, path: string): Promise<string> {
  backupPath = path;
  const result = await service.inspect();
  if (result.canceled) {
    throw new Error("The inspection was cancelled.");
  }
  return result.token;
}

function usernames(target: ITestWorld): string[] {
  return (readKeyring(target.files.keyringFile)?.users ?? []).map(
    (entry) => entry.username
  );
}

function stagedFolders(): string[] {
  const root = join(world.dir, IMPORT_STAGING);
  return existsSync(root) ? readdirSync(root) : [];
}

beforeEach(async () => {
  world = await createWorld();
  await setUpWorld(world);
  out = join(world.dir, "out");
  await mkdir(out);
  locked = [];
  backupPath = "";
});

afterEach(async () => {
  await world.cleanup();
});

describe("export", () => {
  it("writes a backup of three stored entries and records it", async () => {
    const path = await exportBackup();
    const parts = await partsOf(path);
    expect(parts.manifest).toMatchObject({
      format: "spendfold-backup",
      formatVersion: 1,
      appVersion: "1.2.3",
      createdAt: "2026-12-14T10:00:00.000Z",
      migrations: APP_MIGRATIONS,
    });
    // Nothing in clear: the database is the encrypted copy.
    expect(parts.database.includes("SQLite format 3")).toBe(false);
    expect(parts.keyring.equals(await readFile(world.files.keyringFile))).toBe(
      true
    );
    expect(
      listAuditEvents(world.session.db(), {
        fromAt: "2026-01-01T00:00:00.000Z",
        beforeAt: "2027-01-01T00:00:00.000Z",
        action: "EXPORT",
        direction: "desc",
      }).rows
    ).toMatchObject([{ entity: "backup", entityId: null, userId: 1 }]);
    // No temporary files stay behind.
    expect(
      readdirSync(world.dir).filter((name) => name.startsWith("."))
    ).toEqual([]);
    expect(readdirSync(out)).toStrictEqual([
      "Spendfold-backup-2026-12-14.spendfold",
    ]);
  });

  it("asks for the file with the backup file type", async () => {
    const chooseSavePath = vi.fn(() => Promise.resolve(undefined));
    expect(
      await serviceFor(world, { chooseSavePath }).exportBackup()
    ).toStrictEqual({ saved: false });
    expect(chooseSavePath).toHaveBeenCalledWith(
      "Spendfold-backup-2026-12-14.spendfold",
      BACKUP_FILE_TYPE
    );
  });

  it("reports a folder it cannot write to and leaves nothing", async () => {
    const service = serviceFor(world, {
      chooseSavePath: () =>
        Promise.resolve(join(out, "missing", "b.spendfold")),
    });
    await expect(service.exportBackup()).rejects.toMatchObject({
      code: "SPF-4001",
    });
    expect(
      readdirSync(world.dir).filter((name) => name.startsWith("."))
    ).toEqual([]);
  });

  it("stops when the session locks while the dialog is open", async () => {
    const service = serviceFor(world, {
      chooseSavePath: (name) => {
        world.session.lock("idle");
        return Promise.resolve(join(out, name));
      },
    });
    await expect(service.exportBackup()).rejects.toMatchObject({
      code: "SPF-3001",
    });
    expect(readdirSync(out)).toStrictEqual([]);
  });

  it("needs a session, and runs one backup task at a time", async () => {
    let answer: (path: string | undefined) => void = () => undefined;
    const service = serviceFor(world, {
      chooseSavePath: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    });
    const first = service.exportBackup();
    await expect(service.inspect()).rejects.toMatchObject({ code: "SPF-5006" });
    answer(undefined);
    expect(await first).toStrictEqual({ saved: false });

    world.session.lock("manual");
    await expect(service.exportBackup()).rejects.toMatchObject({
      code: "SPF-3001",
    });
    await expect(service.inspect()).rejects.toMatchObject({ code: "SPF-3001" });
    await expect(
      service.importBackup({
        token: "0".repeat(32),
        username: "ana",
        password: ADMIN.password,
      })
    ).rejects.toMatchObject({ code: "SPF-3001" });
  });
});

describe("inspect", () => {
  it("checks and stages a backup, replacing one staged before", async () => {
    const service = serviceFor(world);
    const path = await exportBackup(service);
    backupPath = path;
    const result = await service.inspect();
    expect(result).toMatchObject({
      canceled: false,
      createdAt: "2026-12-14T10:00:00.000Z",
      appVersion: "1.2.3",
      sizeBytes: (await readFile(path)).length,
    });
    const first = stagedFolders();
    expect(first).toHaveLength(1);
    await service.inspect();
    expect(stagedFolders()).toHaveLength(1);
    expect(stagedFolders()).not.toStrictEqual(first);
  });

  it("does nothing when cancelled", async () => {
    const service = serviceFor(world, {
      chooseOpenPath: () => Promise.resolve(undefined),
    });
    expect(await service.inspect()).toStrictEqual({ canceled: true });
  });

  it("refuses a file of 4 GiB or more before reading it", async () => {
    const path = join(out, "huge.spendfold");
    const handle = await open(path, "w");
    await handle.truncate(ZIP_MAX_BYTES + 1);
    await handle.close();
    await expect(stage(serviceFor(world), path)).rejects.toMatchObject({
      code: "SPF-5004",
    });
    expect(stagedFolders()).toStrictEqual([]);
  });

  it("refuses a damaged backup and removes what it staged", async () => {
    const parts = await partsOf(await exportBackup());
    const manifest = buildManifest({
      ...parts.manifest,
      database: { ...digestBytes(parts.database), sha256: "0".repeat(64) },
      keyring: digestBytes(parts.keyring),
    });
    await expect(
      stage(serviceFor(world), await craft("bad.spendfold", parts, manifest))
    ).rejects.toMatchObject({ code: "SPF-5002" });
    expect(stagedFolders()).toStrictEqual([]);
  });

  it.each([
    ["a newer schema", [...APP_MIGRATIONS, "9999_future"], "SPF-5003"],
    ["another line of the app", ["0000_other"], "SPF-5001"],
  ])("refuses %s", async (_label, migrations, code) => {
    const parts = await partsOf(await exportBackup());
    await expect(
      stage(
        serviceFor(world),
        await craft("other.spendfold", { ...parts, migrations })
      )
    ).rejects.toMatchObject({ code });
  });

  it("refuses a damaged keyring, or one too costly to open", async () => {
    const parts = await partsOf(await exportBackup());
    const service = serviceFor(world);
    await expect(
      stage(
        service,
        await craft("k1.spendfold", { ...parts, keyring: Buffer.from("{") })
      )
    ).rejects.toMatchObject({ code: "SPF-5002" });

    const keyring = JSON.parse(parts.keyring.toString("utf8")) as {
      recovery: { kdf: { memoryCost: number } };
    };
    keyring.recovery.kdf.memoryCost = 64 * 1024 * 5;
    await expect(
      stage(
        service,
        await craft("k2.spendfold", {
          ...parts,
          keyring: Buffer.from(JSON.stringify(keyring)),
        })
      )
    ).rejects.toMatchObject({ code: "SPF-5001" });
  });
});

describe("import", () => {
  it("replaces the data with the backup and asks to sign in again", async () => {
    const service = serviceFor(world);
    const path = await exportBackup(service);
    await addUser(world, "bo");
    expect(usernames(world)).toStrictEqual(["ana", "bo"]);
    world.clock.advance(60_000);

    const token = await stage(service, path);
    expect(
      await service.importBackup({
        token,
        username: "ana",
        password: ADMIN.password,
      })
    ).toBeNull();

    expect(locked).toStrictEqual(["import"]);
    expect(world.session.user()).toBeUndefined();
    expect(usernames(world)).toStrictEqual(["ana"]);
    expect(existsSync(`${world.files.databaseFile}${PREVIOUS_SUFFIX}`)).toBe(
      true
    );
    expect(existsSync(`${world.files.keyringFile}${PREVIOUS_SUFFIX}`)).toBe(
      true
    );
    expect(stagedFolders()).toStrictEqual([]);

    // The imported data opens with the backup's own password.
    const auth = createAuthService({
      files: world.files,
      openStore: openStoreOf(world),
      session: world.session,
      throttle: world.throttle,
      clock: world.clock,
      kdf: TEST_KDF,
      onSignIn: () => undefined,
    });
    await auth.signIn({ username: "ana", password: ADMIN.password });
    const db = world.session.db();
    expect(findUserByUsername(db, "bo")).toBeUndefined();
    expect(
      listAuditEvents(db, {
        fromAt: "2026-01-01T00:00:00.000Z",
        beforeAt: "2027-01-01T00:00:00.000Z",
        action: "IMPORT",
        direction: "desc",
      }).rows
    ).toMatchObject([{ entity: "backup", userId: 1 }]);

    // The token is spent.
    await expect(
      service.importBackup({ token, username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: "SPF-5007" });
  });

  it("migrates a backup from an older version of the app", async () => {
    // A folder set up with the first migration only.
    const oldMigrations = join(world.dir, "old-drizzle");
    await mkdir(join(oldMigrations, "meta"), { recursive: true });
    const [first] = APP_MIGRATIONS;
    await copyFile(
      join(MIGRATIONS, `${String(first)}.sql`),
      join(oldMigrations, `${String(first)}.sql`)
    );
    const journal = JSON.parse(
      await readFile(join(MIGRATIONS, "meta", "_journal.json"), "utf8")
    ) as { entries: unknown[] };
    await writeFile(
      join(oldMigrations, "meta", "_journal.json"),
      JSON.stringify({ ...journal, entries: journal.entries.slice(0, 1) })
    );
    const older = await createWorld();
    try {
      const setup = createSetupService({
        files: older.files,
        migrationsFolder: oldMigrations,
        session: older.session,
        clock: older.clock,
        kdf: TEST_KDF,
        pickGroups: () => [0, 6],
        onSignIn: () => undefined,
      });
      const prepared = setup.prepare();
      const groups = prepared.recoveryKey.split("-");
      await setup.complete({
        currency: "EUR",
        admin: {
          username: "old",
          displayName: "Old",
          password: ADMIN.password,
        },
        confirmation: [groups[0] ?? "", groups[6] ?? ""],
      });
      await serviceFor(older, {
        migrations: readMigrationTags(oldMigrations),
      }).exportBackup();

      const service = serviceFor(world);
      const token = await stage(
        service,
        join(out, "Spendfold-backup-2026-12-14.spendfold")
      );
      await service.importBackup({
        token,
        username: "old",
        password: ADMIN.password,
      });
      expect(usernames(world)).toStrictEqual(["old"]);
    } finally {
      await older.cleanup();
    }
  });

  it("needs a known account's password, through the login delay", async () => {
    const service = serviceFor(world);
    const token = await stage(service, await exportBackup(service));
    await expect(
      service.importBackup({ token, username: "ana", password: "wrong pass" })
    ).rejects.toMatchObject({ code: "SPF-3004" });
    await expect(
      service.importBackup({ token, username: "zed", password: "wrong pass" })
    ).rejects.toMatchObject({ code: "SPF-3010" });
    world.clock.advance(60_000);
    await expect(
      service.importBackup({ token, username: "zed", password: "wrong pass" })
    ).rejects.toMatchObject({ code: "SPF-3004" });
    expect(locked).toStrictEqual([]);
    expect(world.session.user()?.username).toBe("ana");
  });

  it("spends the app's own Argon2id cost on an unknown account", async () => {
    const service = serviceFor(world, {}, false);
    const token = await stage(service, await exportBackup(service));
    await expect(
      service.importBackup({ token, username: "zed", password: "wrong pass" })
    ).rejects.toMatchObject({ code: "SPF-3004" });
  });

  it("needs an active admin of the backup", async () => {
    await addUser(world, "bo");
    // An entry whose account is not in the database.
    const keyring = readKeyring(world.files.keyringFile);
    const ghost = await sealEntry(
      world.session.dataKey(),
      TEMPORARY,
      userAad(99),
      TEST_KDF
    );
    await writeFile(
      world.files.keyringFile,
      JSON.stringify({
        ...keyring,
        users: [
          ...(keyring?.users ?? []),
          { userId: 99, username: "ghost", ...ghost },
        ],
      })
    );
    const service = serviceFor(world);
    const token = await stage(service, await exportBackup(service));
    for (const username of ["bo", "ghost"]) {
      world.clock.advance(60_000);
      await expect(
        service.importBackup({ token, username, password: TEMPORARY })
      ).rejects.toMatchObject({ code: "SPF-5008" });
    }
  });

  it("refuses a backup whose database is damaged inside", async () => {
    // Enough rows for many pages, in one transaction to stay fast.
    world.session.db().transaction((tx) => {
      for (let index = 0; index < 4000; index += 1) {
        recordAudit(tx, {
          userId: 1,
          action: "LOGIN",
          entity: "user",
          entityId: 1,
          at: world.clock.now().toISOString(),
        });
      }
    });
    const parts = await partsOf(await exportBackup());
    const service = serviceFor(world);

    // A page in the middle: the database opens, the checks find it.
    const middle = Buffer.from(parts.database);
    const page = 4096 * Math.floor(middle.length / 4096 / 2);
    middle.writeUInt8(middle.readUInt8(page + 100) ^ 0xff, page + 100);
    let token = await stage(
      service,
      await craft("middle.spendfold", { ...parts, database: middle })
    );
    await expect(
      service.importBackup({ token, username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: "SPF-5002" });

    // The first page: the database does not open at all.
    const head = Buffer.from(parts.database);
    head.writeUInt8(head.readUInt8(200) ^ 0xff, 200);
    token = await stage(
      service,
      await craft("head.spendfold", { ...parts, database: head })
    );
    world.clock.advance(60_000);
    await expect(
      service.importBackup({ token, username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: "SPF-5002" });
    expect(locked).toStrictEqual([]);
    expect(world.session.user()?.username).toBe("ana");
  });

  it("passes a failed migration on as it is", async () => {
    const service = serviceFor(world, {
      openDatabase: () => {
        throw new AppError("STORAGE_MIGRATION_FAILED");
      },
    });
    const token = await stage(service, await exportBackup(service));
    await expect(
      service.importBackup({ token, username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: "SPF-1003" });
  });

  it("rolls back a failed swap and keeps the account signed in", async () => {
    const before = await digestFile(world.files.databaseFile);
    const swap: IFileSwap = {
      run: () => {
        throw new Error("disk full");
      },
      recover: () => false,
    };
    const service = serviceFor(world, { swap });
    const token = await stage(service, await exportBackup(service));
    const after = await digestFile(world.files.databaseFile);
    await expect(
      service.importBackup({ token, username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: "SPF-5005" });
    expect(locked).toStrictEqual([]);
    expect(world.session.user()?.username).toBe("ana");
    expect(findUserByUsername(world.session.db(), "ana")).toBeDefined();
    expect(after.size).toBeGreaterThanOrEqual(before.size);
    expect(stagedFolders()).toStrictEqual([]);
  });

  it("locks when the old data cannot be reopened after a rollback", async () => {
    const swap: IFileSwap = {
      run: () => {
        throw new Error("disk full");
      },
      recover: () => false,
    };
    const service = serviceFor(world, {
      swap,
      openDatabase: (file, key) => {
        if (file === world.files.databaseFile) {
          throw new AppError("STORAGE_OPEN_FAILED");
        }
        return openDatabase({ file, key, migrationsFolder: MIGRATIONS });
      },
    });
    const token = await stage(service, await exportBackup(service));
    await expect(
      service.importBackup({ token, username: "ana", password: ADMIN.password })
    ).rejects.toMatchObject({ code: "SPF-5005" });
    expect(locked).toStrictEqual(["manual"]);
    expect(world.session.user()).toBeUndefined();
  });

  it("forgets a staged backup on discard and on lock", async () => {
    const service = serviceFor(world);
    const path = await exportBackup(service);
    const handlers = createBackupHandlers(service);
    const token = await stage(service, path);
    await handlers["backup:discard"]({ token: "f".repeat(32) }, CALL_CONTEXT);
    expect(stagedFolders()).toHaveLength(1);
    await handlers["backup:discard"]({ token }, CALL_CONTEXT);
    expect(stagedFolders()).toStrictEqual([]);
    await expect(
      handlers["backup:import"](
        { token, username: "ana", password: ADMIN.password },
        CALL_CONTEXT
      )
    ).rejects.toMatchObject({ code: "SPF-5007" });

    await stage(service, path);
    service.discardAll();
    expect(stagedFolders()).toStrictEqual([]);
    service.discardAll();
  });
});

describe("handlers", () => {
  it("serve export and inspect", async () => {
    const handlers = createBackupHandlers(serviceFor(world));
    expect(
      await handlers["backup:export"](undefined, CALL_CONTEXT)
    ).toStrictEqual({
      saved: true,
    });
    backupPath = join(out, "Spendfold-backup-2026-12-14.spendfold");
    expect(
      await handlers["backup:inspect"](undefined, CALL_CONTEXT)
    ).toMatchObject({ canceled: false });
  });
});

describe("manifest", () => {
  const valid = {
    format: "spendfold-backup",
    formatVersion: 1,
    appVersion: "1.2.3",
    createdAt: "2026-12-14T10:00:00.000Z",
    migrations: ["0000_a"],
    entries: [
      { name: "spendfold.db", size: 1, sha256: "a".repeat(64) },
      { name: "keyring.json", size: 2, sha256: "b".repeat(64) },
    ],
  };
  const json = (value: unknown): Buffer => Buffer.from(JSON.stringify(value));

  it("reads a valid manifest", () => {
    expect(parseManifest(json(valid))).toStrictEqual(
      backupManifestSchema.parse(valid)
    );
  });

  it.each([
    ["text that is not JSON", Buffer.from("{"), "SPF-5001"],
    ["another kind of file", json({ format: "zip" }), "SPF-5001"],
    ["a newer format", json({ ...valid, formatVersion: 2 }), "SPF-5003"],
    ["a broken manifest", json({ ...valid, entries: [] }), "SPF-5001"],
  ])("refuses %s", (_label, bytes, code) => {
    expect(() => parseManifest(bytes)).toThrow(
      expect.objectContaining({ code }) as Error
    );
  });

  it("checks sizes as well as hashes", () => {
    const manifest = backupManifestSchema.parse(valid);
    const entry = (size: number, sha256: string): IReadEntry => ({
      size,
      sha256,
      bytes: Buffer.alloc(0),
      file: "",
    });
    const entries = {
      "spendfold.db": entry(1, "a".repeat(64)),
      "keyring.json": entry(2, "b".repeat(64)),
    };
    expect(() => {
      checkBackup(manifest, entries, ["0000_a", "0001_b"]);
    }).not.toThrow();
    expect(() => {
      checkBackup(
        manifest,
        { ...entries, "keyring.json": entry(3, "b".repeat(64)) },
        ["0000_a"]
      );
    }).toThrow(expect.objectContaining({ code: "SPF-5002" }) as Error);
  });
});
