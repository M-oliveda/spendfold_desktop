import { AppError } from "../lib/app-error.ts";
import { readKeyring, writeKeyring } from "./keyring.ts";

import type { Keyring } from "./keyring.ts";

/**
 * Reads the keyring of a set-up folder.
 *
 * @throws AppError `DATA_FOLDER_INCOMPLETE` when the file is missing,
 *   `KEYRING_CORRUPT` when it is damaged.
 */
export function requireKeyring(file: string): Keyring {
  const keyring = readKeyring(file);
  if (keyring === undefined) {
    throw new AppError("DATA_FOLDER_INCOMPLETE");
  }
  return keyring;
}

/**
 * Reads, changes and saves the keyring in one synchronous step. Run it last
 * inside a database transaction: if the write throws, the transaction rolls
 * back, so the database and the keyring change together. Reading again here
 * (not before a slow Argon2id step) never loses another change.
 */
export function changeKeyring(
  file: string,
  change: (keyring: Keyring) => Keyring
): void {
  writeKeyring(file, change(requireKeyring(file)));
}
