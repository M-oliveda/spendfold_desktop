import { existsSync, rmSync } from "node:fs";

/** The two files that make a data folder (MASTERPLAN 4.4). */
export interface IStoreFiles {
  readonly databaseFile: string;
  readonly keyringFile: string;
}

/** Where the data folder stands before anyone signs in. */
export type FolderState = "setup" | "locked" | "incomplete";

/** Suffix of files setup writes before they are renamed into place. */
export const PARTIAL_SUFFIX = ".partial";

/**
 * Reads the folder's state. Both files: set up. Neither: first run. Only one
 * of them: `incomplete`, which the app reports and never repairs, so a lost
 * keyring can never lead to deleting the database (or the other way round).
 */
export function readFolderState(files: IStoreFiles): FolderState {
  const hasDatabase = existsSync(files.databaseFile);
  const hasKeyring = existsSync(files.keyringFile);
  if (hasDatabase && hasKeyring) {
    return "locked";
  }
  return hasDatabase || hasKeyring ? "incomplete" : "setup";
}

/** The temporary names setup writes to. */
export function partialFiles(files: IStoreFiles): IStoreFiles {
  return {
    databaseFile: `${files.databaseFile}${PARTIAL_SUFFIX}`,
    keyringFile: `${files.keyringFile}${PARTIAL_SUFFIX}`,
  };
}

/**
 * Removes what an interrupted setup left behind. Only the `.partial` files
 * (and the keyring's `.tmp`) are touched, never a real data file.
 */
export function removePartialFiles(files: IStoreFiles): void {
  const partial = partialFiles(files);
  for (const file of [
    partial.databaseFile,
    partial.keyringFile,
    `${partial.keyringFile}.tmp`,
  ]) {
    rmSync(file, { force: true });
  }
}
