import { AppError } from "../lib/app-error.ts";

import type { IDatabaseHandle } from "./client.ts";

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
export function writeEncryptedCopy(
  handle: Pick<IDatabaseHandle, "sqlite">,
  destination: string
): void {
  try {
    handle.sqlite.prepare("VACUUM INTO ?").run(destination);
  } catch (error) {
    throw new AppError("STORAGE_BACKUP_FAILED", { cause: error });
  }
}
