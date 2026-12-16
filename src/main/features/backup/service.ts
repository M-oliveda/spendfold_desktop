import { randomBytes } from "node:crypto";
import { readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

import { AUDIT_ENTITIES } from "../../../shared/audit.ts";
import { toLocalIsoDate } from "../../../shared/dates.ts";
import { ERROR_CODES } from "../../../shared/errors.ts";
import {
  BACKUP_ENTRY_NAMES,
  BACKUP_EXTENSION,
} from "../../../shared/schemas/backup.ts";
import { wipe } from "../../crypto/data-key.ts";
import { KDF_PARAMS } from "../../crypto/kdf.ts";
import {
  findUserEntry,
  keyringSchema,
  openEntry,
  spendDecoyWork,
  userAad,
} from "../../crypto/keyring.ts";
import { AppError } from "../../lib/app-error.ts";
import { recordAudit } from "../audit/repository.ts";
import { findUserById } from "../users/repository.ts";
import {
  digestBytes,
  digestFile,
  readStoredZip,
  writeStoredZip,
  ZIP_MAX_BYTES,
} from "./bundle.ts";
import { buildManifest, checkBackup, parseManifest } from "./manifest.ts";
import { checkStagedIntegrity, copyEncrypted } from "./repository.ts";
import { IMPORT_STAGING } from "./swap.ts";

import type { LockReason, SessionUser } from "../../../shared/schemas/auth.ts";
import type {
  BackupInspectResult,
  backupImportSchema,
} from "../../../shared/schemas/backup.ts";
import type { ExportResult } from "../../../shared/schemas/paging.ts";
import type { z } from "../../../shared/zod.ts";
import type { ChooseOpenPath } from "../../app/open-dialog.ts";
import type { ChooseSavePath, ISaveFileType } from "../../app/save-dialog.ts";
import type { IKdfParams } from "../../crypto/kdf.ts";
import type { Keyring } from "../../crypto/keyring.ts";
import type { IClock } from "../../lib/clock.ts";
import type { ILoginThrottle } from "../../session/login-throttle.ts";
import type {
  ISessionStore,
  IStoreHandle,
} from "../../session/session-store.ts";
import type { IFileSwap } from "./swap.ts";

// Backup export and import (MASTERPLAN 4.10, D21; owner decisions, Phase 9;
// ADR 0010). Admins only (the router checks the role).

/** Backups in the save dialog. */
export const BACKUP_FILE_TYPE: ISaveFileType = {
  titleKey: "app:backup.saveTitle",
  nameKey: "app:backup.fileType",
  extensions: [BACKUP_EXTENSION],
};

/** Backups in the open dialog. */
export const BACKUP_OPEN_FILE_TYPE: ISaveFileType = {
  ...BACKUP_FILE_TYPE,
  titleKey: "app:backup.openTitle",
};

/** The largest `manifest.json` and `keyring.json` in a backup. */
export const MANIFEST_MAX_BYTES = 64 * 1024;
export const KEYRING_MAX_BYTES = 1024 * 1024;

/**
 * The most Argon2id cost a backup's keyring may ask for: four times the
 * app's own, so a crafted file cannot make the app derive for minutes or
 * run out of memory.
 */
const KDF_CEILING = 4;

/** The data folder's files. */
export interface IBackupFiles {
  readonly dataDir: string;
  readonly databaseFile: string;
  readonly keyringFile: string;
}

/** What {@link createBackupService} needs. */
export interface IBackupServiceDeps {
  readonly files: IBackupFiles;
  readonly session: ISessionStore;
  readonly throttle: ILoginThrottle;
  readonly clock: IClock;
  readonly appVersion: string;
  /** The app's migration tags, oldest first. */
  readonly migrations: readonly string[];
  /** Opens and migrates a database file (`openDatabase` in the app). */
  readonly openDatabase: (file: string, key: Buffer) => IStoreHandle;
  readonly chooseSavePath: ChooseSavePath;
  readonly chooseOpenPath: ChooseOpenPath;
  readonly swap: IFileSwap;
  /** Tells the window the session ended (`session:locked`, the menu). */
  readonly onLocked: (reason: LockReason) => void;
  /** Argon2id cost of decoy work; tests lower it. */
  readonly kdf?: IKdfParams;
}

/** Backup export and import. */
export interface IBackupService {
  /** `backup:export`. */
  exportBackup: () => Promise<ExportResult>;
  /** `backup:inspect`: chooses a backup, checks it and stages it. */
  inspect: () => Promise<BackupInspectResult>;
  /** `backup:import`: replaces the data with the staged backup. */
  importBackup: (input: z.output<typeof backupImportSchema>) => Promise<null>;
  /** `backup:discard`: forgets a staged backup. */
  discard: (token: string) => Promise<null>;
  /** Forgets every staged backup (on lock). */
  discardAll: () => void;
}

/** A staged backup. */
interface IStaged {
  readonly token: string;
  readonly folder: string;
  readonly keyring: Keyring;
}

function within(kdf: IKdfParams): boolean {
  return (
    kdf.memoryCost <= KDF_PARAMS.memoryCost * KDF_CEILING &&
    kdf.timeCost <= KDF_PARAMS.timeCost * KDF_CEILING &&
    kdf.parallelism <= KDF_PARAMS.parallelism * KDF_CEILING
  );
}

/** Reads a staged keyring; refuses one that is damaged or too costly. */
function readStagedKeyring(bytes: Buffer): Keyring {
  let keyring: Keyring;
  try {
    keyring = keyringSchema.parse(JSON.parse(bytes.toString("utf8")));
  } catch (error) {
    throw new AppError("BACKUP_DAMAGED", { cause: error });
  }
  const entries = [keyring.recovery, ...keyring.users];
  if (!entries.every((entry) => within(entry.kdf))) {
    throw new AppError("BACKUP_INVALID");
  }
  return keyring;
}

/** Creates the backup service. Electron-free. */
export function createBackupService(deps: IBackupServiceDeps): IBackupService {
  const kdf = deps.kdf ?? KDF_PARAMS;
  const stagingRoot = join(deps.files.dataDir, IMPORT_STAGING);
  let busy = false;
  let staged: IStaged | undefined;

  function signedIn(): SessionUser {
    const user = deps.session.user();
    if (user === undefined) {
      throw new AppError("SESSION_LOCKED");
    }
    return user;
  }

  /** Runs one export or import at a time. */
  async function exclusive<T>(work: () => Promise<T>): Promise<T> {
    if (busy) {
      throw new AppError("BACKUP_BUSY");
    }
    busy = true;
    try {
      return await work();
    } finally {
      busy = false;
    }
  }

  function forget(): void {
    if (staged !== undefined) {
      rmSync(staged.folder, { recursive: true, force: true });
      staged = undefined;
    }
  }

  async function writeBackup(target: string, userId: number): Promise<void> {
    const token = randomBytes(8).toString("hex");
    const copy = join(deps.files.dataDir, `.backup-${token}.db`);
    const partial = `${target}.partial`;
    try {
      // The copy and the keyring are taken together, synchronously: the
      // keyring wraps the copy's data key whatever accounts change later.
      copyEncrypted(deps.session.db(), copy);
      const keyring = readFileSync(deps.files.keyringFile);
      const database = await digestFile(copy);
      const keyringDigest = digestBytes(keyring);
      const now = deps.clock.now();
      const manifest = buildManifest({
        appVersion: deps.appVersion,
        createdAt: now.toISOString(),
        migrations: deps.migrations,
        database,
        keyring: keyringDigest,
      });
      rmSync(partial, { force: true });
      await writeStoredZip(
        partial,
        [
          {
            name: BACKUP_ENTRY_NAMES.manifest,
            digest: digestBytes(manifest),
            source: manifest,
          },
          {
            name: BACKUP_ENTRY_NAMES.database,
            digest: database,
            source: { file: copy },
          },
          {
            name: BACKUP_ENTRY_NAMES.keyring,
            digest: keyringDigest,
            source: keyring,
          },
        ],
        now
      );
      renameSync(partial, target);
    } catch (error) {
      rmSync(partial, { force: true });
      throw error instanceof AppError
        ? error
        : new AppError("EXPORT_WRITE_FAILED", { cause: error });
    } finally {
      rmSync(copy, { force: true });
    }
    recordAudit(deps.session.db(), {
      userId,
      action: "EXPORT",
      entity: AUDIT_ENTITIES.backup,
      entityId: null,
      at: deps.clock.now().toISOString(),
    });
  }

  async function stage(source: string): Promise<BackupInspectResult> {
    const sizeBytes = statSync(source).size;
    if (sizeBytes > ZIP_MAX_BYTES) {
      throw new AppError("BACKUP_TOO_LARGE");
    }
    const token = randomBytes(16).toString("hex");
    const folder = join(stagingRoot, token);
    await mkdir(folder, { recursive: true, mode: 0o700 });
    try {
      const entries = await readStoredZip({
        source,
        limits: {
          [BACKUP_ENTRY_NAMES.manifest]: MANIFEST_MAX_BYTES,
          [BACKUP_ENTRY_NAMES.database]: ZIP_MAX_BYTES,
          [BACKUP_ENTRY_NAMES.keyring]: KEYRING_MAX_BYTES,
        },
        onDisk: [BACKUP_ENTRY_NAMES.database, BACKUP_ENTRY_NAMES.keyring],
        tooLargeIsSize: [BACKUP_ENTRY_NAMES.database],
        folder,
      });
      const manifest = parseManifest(
        entries[BACKUP_ENTRY_NAMES.manifest].bytes
      );
      checkBackup(manifest, entries, deps.migrations);
      const keyring = readStagedKeyring(
        readFileSync(entries[BACKUP_ENTRY_NAMES.keyring].file)
      );
      staged = { token, folder, keyring };
      return {
        canceled: false,
        token,
        createdAt: manifest.createdAt,
        appVersion: manifest.appVersion,
        sizeBytes,
      };
    } catch (error) {
      await rm(folder, { recursive: true, force: true });
      throw error;
    }
  }

  /**
   * Unwraps the backup's data key with an account in it, then opens and
   * migrates the staged copy, checks it and records the import in it. The
   * account must be an active admin of the backup.
   */
  async function prepare(
    current: IStaged,
    input: z.output<typeof backupImportSchema>
  ): Promise<void> {
    const dek = await deps.throttle.attempt(async () => {
      const entry = findUserEntry(current.keyring, input.username);
      if (entry === undefined) {
        await spendDecoyWork(input.password, kdf);
        throw new AppError("AUTH_INVALID_CREDENTIALS");
      }
      const key = await openEntry(entry, input.password, userAad(entry.userId));
      if (key === undefined) {
        throw new AppError("AUTH_INVALID_CREDENTIALS");
      }
      return { key, userId: entry.userId };
    });
    try {
      let handle: IStoreHandle;
      try {
        handle = deps.openDatabase(
          join(current.folder, BACKUP_ENTRY_NAMES.database),
          dek.key
        );
      } catch (error) {
        // A key that does not open the copy means the files do not match.
        throw error instanceof AppError &&
          error.code === ERROR_CODES.STORAGE_MIGRATION_FAILED
          ? error
          : new AppError("BACKUP_DAMAGED", { cause: error });
      }
      try {
        checkStagedIntegrity(handle.db);
        const account = findUserById(handle.db, dek.userId);
        if (account?.isActive !== true || account.role !== "ADMIN") {
          throw new AppError("BACKUP_ACCOUNT_NOT_ADMIN");
        }
        recordAudit(handle.db, {
          userId: account.id,
          action: "IMPORT",
          entity: AUDIT_ENTITIES.backup,
          entityId: null,
          at: deps.clock.now().toISOString(),
        });
      } finally {
        handle.close();
      }
    } finally {
      wipe(dek.key);
    }
  }

  /**
   * Swaps the staged files in. The session closes first (the database file
   * is about to move); if the swap fails, the old files are back and the
   * same account is signed in again with them.
   */
  function swapIn(current: IStaged, user: SessionUser): void {
    // Kept only to sign back in after a failed swap; wiped either way.
    const dek = Buffer.from(deps.session.dataKey());
    deps.session.close();
    try {
      deps.swap.run([
        {
          live: deps.files.databaseFile,
          staged: join(current.folder, BACKUP_ENTRY_NAMES.database),
        },
        {
          live: deps.files.keyringFile,
          staged: join(current.folder, BACKUP_ENTRY_NAMES.keyring),
        },
      ]);
    } catch (error) {
      try {
        deps.session.begin(
          user,
          deps.openDatabase(deps.files.databaseFile, dek),
          Buffer.from(dek)
        );
      } catch {
        deps.onLocked("manual");
      }
      throw new AppError("IMPORT_ROLLED_BACK", { cause: error });
    } finally {
      wipe(dek);
    }
    deps.onLocked("import");
  }

  return {
    exportBackup: () =>
      exclusive(async () => {
        const userId = signedIn().id;
        const target = await deps.chooseSavePath(
          `Spendfold-backup-${toLocalIsoDate(deps.clock.now())}.${BACKUP_EXTENSION}`,
          BACKUP_FILE_TYPE
        );
        if (target === undefined) {
          return { saved: false };
        }
        await writeBackup(target, userId);
        return { saved: true };
      }),

    inspect: () =>
      exclusive(async () => {
        signedIn();
        const source = await deps.chooseOpenPath(BACKUP_OPEN_FILE_TYPE);
        if (source === undefined) {
          return { canceled: true };
        }
        forget();
        return stage(source);
      }),

    importBackup: (input) =>
      exclusive(async () => {
        const user = signedIn();
        const current = staged;
        if (current?.token !== input.token) {
          throw new AppError("BACKUP_EXPIRED");
        }
        await prepare(current, input);
        staged = undefined;
        try {
          swapIn(current, user);
        } finally {
          rmSync(current.folder, { recursive: true, force: true });
        }
        return null;
      }),

    discard: (token) => {
      if (staged?.token === token) {
        forget();
      }
      return Promise.resolve(null);
    },

    discardAll: forget,
  };
}
