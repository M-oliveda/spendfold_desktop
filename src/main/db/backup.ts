import { sql } from "drizzle-orm";

import { AppError } from "../lib/app-error.ts";

import type { DbExecutor } from "./client.ts";

/**
 * Writes an encrypted copy of the open database to `destination`, for the
 * backup export (MASTERPLAN 4.10).
 *
 * The Phase 2 spike (ADR 0003) found that SQLite's online backup API
 * (`.backup()`) refuses an encrypted source: SQLite3MultipleCiphers reports
 * "backup is not supported with incompatible source and target databases",
 * because the target it creates has no key. `VACUUM INTO` on the keyed
 * connection writes a compacted copy encrypted with the same key and cipher,
 * which opens only with that key.
 *
 * @throws AppError `STORAGE_BACKUP_FAILED` when the copy cannot be written,
 *   including when `destination` already exists (SQLite never overwrites it).
 */
export function writeEncryptedCopy(db: DbExecutor, destination: string): void {
  try {
    db.run(sql`VACUUM INTO ${destination}`);
  } catch (error) {
    throw new AppError("STORAGE_BACKUP_FAILED", { cause: error });
  }
}

/**
 * Runs SQLite's `integrity_check` on an open database: the import's last
 * look at a backup before it replaces the data (MASTERPLAN 4.10). The check
 * reads every page, and the SQLCipher format authenticates each page (HMAC)
 * as it is read, so a changed byte anywhere fails it, as an error or as a
 * report. SQLite3MultipleCiphers has no `cipher_integrity_check` pragma.
 */
export function passesIntegrityCheck(db: DbExecutor): boolean {
  try {
    return db
      .all<{ integrity_check: string }>(sql`PRAGMA integrity_check`)
      .every((row) => row.integrity_check === "ok");
  } catch {
    return false;
  }
}
