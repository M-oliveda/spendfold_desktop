import { readdir, readFile, realpath, rm, rmdir, stat } from "node:fs/promises";
import { basename, dirname, join, sep } from "node:path";

import { z } from "../../../shared/zod.ts";
import {
  IMPORT_JOURNAL,
  IMPORT_STAGING,
  PREVIOUS_SUFFIX,
} from "../../features/backup/swap.ts";
import { AppError } from "../../lib/app-error.ts";

/** The file the seed writes into every folder it creates. */
export const SEED_MANIFEST = "seed-manifest.json";

/**
 * The dataset's version, written to {@link SEED_MANIFEST}. Bumped when the
 * dataset changes, so a folder built by an older seed can be told apart.
 */
export const SEED_VERSION = 3;

/** The command that rebuilds a seeded folder; `--` passes it past npm. */
export const RESET_COMMAND = "npm run db:seed -- --reset";

/**
 * What the app and the seed create in a data folder (MASTERPLAN 4.4 and
 * 8.1), and so all that `--reset` may delete. `electron-profile/` is
 * Electron's own profile, which the app keeps in the folder when
 * `SPENDFOLD_DATA_DIR` is set.
 */
export const RESETTABLE_ENTRIES = [
  "spendfold.db",
  "keyring.json",
  "preferences.json",
  SEED_MANIFEST,
  "logs",
  "electron-profile",
  // What a backup import leaves (MASTERPLAN 4.10, ADR 0010).
  `spendfold.db${PREVIOUS_SUFFIX}`,
  `keyring.json${PREVIOUS_SUFFIX}`,
  IMPORT_STAGING,
  IMPORT_JOURNAL,
] as const;

/** The data folders in Documents: `Spendfold` and `Spendfold-<env>`. */
const DOCUMENTS_FOLDER = /^spendfold(?:-.*)?$/iu;

/**
 * Electron's `userData` folders (the fallback of MASTERPLAN 4.4): the
 * product names `Spendfold` and `Spendfold <env>`.
 */
const USER_DATA_FOLDER = /^spendfold(?: .*)?$/iu;

/** Where the OS keeps app data: macOS, Windows and Linux. */
const APP_DATA_PARENTS = new Set(["application support", "roaming", ".config"]);

/**
 * Tells whether `path` is, or is inside, a real Spendfold data folder
 * (MASTERPLAN 8.1 guards): `Documents/Spendfold[-<env>]`, wherever Documents
 * lives (OneDrive can move it), or a `Spendfold[ <env>]` folder in the OS
 * app-data folder, which holds the `userData` fallback. Letter case is
 * ignored, as on macOS and Windows file systems. Other folders named like
 * the app, such as a test's `spendfold-seed-1234`, are allowed.
 */
export function isProtectedPath(path: string): boolean {
  const parts = path.split(sep);
  return parts.some((part, index) => {
    const parent = (parts[index - 1] ?? "").toLowerCase();
    return (
      (parent === "documents" && DOCUMENTS_FOLDER.test(part)) ||
      (APP_DATA_PARENTS.has(parent) && USER_DATA_FOLDER.test(part))
    );
  });
}

function refuse(problem: string): AppError {
  return new AppError("VALIDATION_FAILED", { params: { problem } });
}

function isMissing(error: unknown): boolean {
  return Reflect.get(Object(error), "code") === "ENOENT";
}

/** Resolves symbolic links, also for a folder that does not exist yet. */
async function resolveReal(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch (error) {
    if (!isMissing(error)) {
      throw error;
    }
    return join(await realpath(dirname(path)), basename(path));
  }
}

const manifestVersionSchema = z.object({
  seedVersion: z.int().positive(),
});

/**
 * The `seedVersion` in the folder's manifest, or `undefined` when the
 * manifest is missing, unreadable or not one the seed wrote. It only
 * improves an error message, so it never throws.
 */
async function readSeedVersion(dir: string): Promise<number | undefined> {
  try {
    const parsed = manifestVersionSchema.safeParse(
      JSON.parse(await readFile(join(dir, SEED_MANIFEST), "utf8"))
    );
    return parsed.success ? parsed.data.seedVersion : undefined;
  } catch {
    return undefined;
  }
}

/** Where the seed may write. */
export interface ISeedTarget {
  /** The real path of the data folder. */
  readonly dir: string;
  /** Whether the folder exists. */
  readonly exists: boolean;
  /** What `--reset` deletes once the new folder is built; empty otherwise. */
  readonly resetEntries: readonly string[];
}

/**
 * Applies the seed's safety guards (MASTERPLAN 8.1). Nothing is deleted
 * here: with `--reset`, the entries to delete are returned and removed by
 * {@link clearSeedTarget} only after the new folder is fully built.
 *
 * - The target is resolved to its real path, and refused when it is or is
 *   inside a real Spendfold data folder.
 * - A missing or empty folder is accepted.
 * - A non-empty folder is refused, naming an out-of-date seeded folder's
 *   version, unless `--reset` is given and the folder
 *   holds `seed-manifest.json` (the seed made it) and nothing but
 *   {@link RESETTABLE_ENTRIES}, so the seed never deletes something it did
 *   not create.
 *
 * @throws AppError `VALIDATION_FAILED` with `params.problem`.
 */
export async function prepareSeedTarget(
  dataDir: string,
  reset: boolean
): Promise<ISeedTarget> {
  let dir: string;
  try {
    dir = await resolveReal(dataDir);
  } catch {
    throw refuse("The parent folder of SPENDFOLD_DATA_DIR does not exist");
  }
  if (isProtectedPath(dir)) {
    throw refuse("SPENDFOLD_DATA_DIR points to a real Spendfold data folder");
  }

  let entries: string[];
  try {
    if (!(await stat(dir)).isDirectory()) {
      throw refuse("SPENDFOLD_DATA_DIR is not a folder");
    }
    entries = await readdir(dir);
  } catch (error) {
    if (isMissing(error)) {
      return { dir, exists: false, resetEntries: [] };
    }
    throw error;
  }
  if (entries.length === 0) {
    return { dir, exists: true, resetEntries: [] };
  }
  if (!reset) {
    const version = entries.includes(SEED_MANIFEST)
      ? await readSeedVersion(dir)
      : undefined;
    if (version !== undefined && version < SEED_VERSION) {
      throw refuse(
        `SPENDFOLD_DATA_DIR was seeded by seed version ${String(version)}, but the current dataset is version ${String(SEED_VERSION)}; rebuild it with \`${RESET_COMMAND}\` (close the app first)`
      );
    }
    throw refuse(
      `SPENDFOLD_DATA_DIR is not empty; pass --reset to rebuild a seeded folder (\`${RESET_COMMAND}\`)`
    );
  }
  if (!entries.includes(SEED_MANIFEST)) {
    throw refuse("--reset refused: the folder was not created by the seed");
  }
  const resettable: readonly string[] = RESETTABLE_ENTRIES;
  const unknown = entries.filter((entry) => !resettable.includes(entry));
  if (unknown.length > 0) {
    throw refuse(
      `--reset refused: the folder holds files the seed did not create (${unknown.join(", ")})`
    );
  }
  return { dir, exists: true, resetEntries: entries };
}

/**
 * Deletes what `--reset` may delete, then the now-empty folder, so the new
 * one can be renamed into its place.
 */
export async function clearSeedTarget(target: ISeedTarget): Promise<void> {
  for (const entry of target.resetEntries) {
    await rm(join(target.dir, entry), { recursive: true, force: true });
  }
  if (target.exists) {
    await rmdir(target.dir);
  }
}
