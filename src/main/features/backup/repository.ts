import { passesIntegrityCheck, writeEncryptedCopy } from "../../db/backup.ts";
import { AppError } from "../../lib/app-error.ts";

import type { DbExecutor } from "../../db/client.ts";

/**
 * Writes an encrypted copy of the open database for an export.
 *
 * @throws AppError `STORAGE_BACKUP_FAILED` when it cannot be written.
 */
export function copyEncrypted(db: DbExecutor, destination: string): void {
  writeEncryptedCopy(db, destination);
}

/**
 * Checks a staged backup's database after it opened and migrated.
 *
 * @throws AppError `BACKUP_DAMAGED` when a page or the structure is bad.
 */
export function checkStagedIntegrity(db: DbExecutor): void {
  if (!passesIntegrityCheck(db)) {
    throw new AppError("BACKUP_DAMAGED");
  }
}
