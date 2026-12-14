// `better-sqlite3` is installed as an npm alias of
// better-sqlite3-multiple-ciphers (package.json), so Drizzle's driver and
// this module load the same SQLCipher-capable build.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { AppError } from "../lib/app-error.ts";
import * as schema from "./schema.ts";

import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

/** Length of the data encryption key, in bytes (MASTERPLAN 4.5). */
export const DATA_KEY_BYTES = 32;

/** The Drizzle database, typed with the schema. */
export type AppDatabase = BetterSQLite3Database<typeof schema>;

/** A transaction of {@link AppDatabase}. */
export type AppTransaction = Parameters<
  Parameters<AppDatabase["transaction"]>[0]
>[0];

/** What repositories run on: the database or a transaction on it. */
export type DbExecutor = AppDatabase | AppTransaction;

/** An open, unlocked and migrated database. */
export interface IDatabaseHandle {
  readonly db: AppDatabase;
  /** The raw connection, for pragmas and the encrypted copy. */
  readonly sqlite: Database.Database;
  /** Closes the connection. Safe to call twice. */
  readonly close: () => void;
}

/** What {@link openDatabase} needs. */
export interface IOpenDatabaseOptions {
  /** The database file; created when it does not exist. */
  readonly file: string;
  /** The 32-byte data encryption key (DEK). Never logged. */
  readonly key: Buffer;
  /** The folder of generated migrations (`drizzle/`). */
  readonly migrationsFolder: string;
  /** How long to wait for a lock; the seed uses 0 (MASTERPLAN 8.1). */
  readonly busyTimeoutMs?: number;
}

/** SQLite's "file is not a database": a wrong key or a foreign file. */
const NOT_A_DATABASE = "SQLITE_NOTADB";

/** Another connection (the app, or a seed run) holds a lock on the file. */
const BUSY = "SQLITE_BUSY";

/**
 * Maps an error from opening or keying the file to its stable code: a wrong
 * key (or a file that is not a database), a lock held by another connection,
 * or any other failure to open.
 */
export function classifyOpenError(
  error: unknown
): "STORAGE_WRONG_KEY" | "STORAGE_BUSY" | "STORAGE_OPEN_FAILED" {
  const code: unknown = Reflect.get(Object(error), "code");
  if (code === NOT_A_DATABASE) {
    return "STORAGE_WRONG_KEY";
  }
  return code === BUSY ? "STORAGE_BUSY" : "STORAGE_OPEN_FAILED";
}

/**
 * Opens the encrypted database (MASTERPLAN 4.3 and 4.5, ADR 0001 and 0002).
 *
 * The file uses the SQLCipher 4 format (`cipher=sqlcipher`, `legacy=4`), so
 * standard SQLCipher tools can open it with the key. The raw key is given as
 * `x'…'`, which skips SQLCipher's own key derivation: the DEK is already
 * random (the password is stretched by Argon2id when the DEK is wrapped).
 * A wrong key only shows on the first read, so the schema is read at once.
 * Then the connection pragmas are set and pending migrations applied.
 *
 * The hex form of the key is a JavaScript string that cannot be wiped; it
 * lives only for this call (the caller owns and wipes the `Buffer`).
 *
 * @throws AppError `STORAGE_WRONG_KEY` for a wrong key or a file that is not
 *   a Spendfold database, `STORAGE_BUSY` when another connection holds a
 *   lock past the timeout, `STORAGE_OPEN_FAILED` when the file cannot be
 *   opened, `STORAGE_MIGRATION_FAILED` when a migration fails (the
 *   transaction is rolled back, so the data is unchanged).
 */
export function openDatabase(options: IOpenDatabaseOptions): IDatabaseHandle {
  if (options.key.length !== DATA_KEY_BYTES) {
    throw new Error(`The data key must be ${String(DATA_KEY_BYTES)} bytes.`);
  }

  let sqlite: Database.Database;
  try {
    // The wait for a lock applies from the first statement, the key check
    // included, so a held lock fails fast when the timeout is 0 (the seed).
    sqlite = new Database(options.file, {
      timeout: options.busyTimeoutMs ?? 5000,
    });
  } catch (error) {
    throw new AppError(classifyOpenError(error), { cause: error });
  }

  try {
    sqlite.pragma("cipher = 'sqlcipher'");
    sqlite.pragma("legacy = 4");
    sqlite.pragma(`key = "x'${options.key.toString("hex")}'"`);
    sqlite.prepare("SELECT count(*) FROM sqlite_master").get();
  } catch (error) {
    sqlite.close();
    throw new AppError(classifyOpenError(error), { cause: error });
  }

  // MASTERPLAN 4.3: real foreign keys; no -wal or -shm side files (safer in a
  // synced Documents folder); deleted content overwritten. The bounded wait
  // (busy_timeout) is the constructor's `timeout` above.
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("journal_mode = DELETE");
  sqlite.pragma("secure_delete = ON");

  const db = drizzle({ client: sqlite, schema });
  try {
    migrate(db, { migrationsFolder: options.migrationsFolder });
  } catch (error) {
    sqlite.close();
    throw new AppError("STORAGE_MIGRATION_FAILED", { cause: error });
  }

  return {
    db,
    sqlite,
    close: () => {
      if (sqlite.open) {
        sqlite.close();
      }
    },
  };
}
