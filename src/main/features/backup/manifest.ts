import {
  BACKUP_ENTRY_NAMES,
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  backupManifestSchema,
} from "../../../shared/schemas/backup.ts";
import { z } from "../../../shared/zod.ts";
import { compareMigrations } from "../../db/migrations-info.ts";
import { AppError } from "../../lib/app-error.ts";

import type {
  BackupDataEntry,
  BackupManifest,
} from "../../../shared/schemas/backup.ts";
import type { IDigest, IReadEntry } from "./bundle.ts";

/** What {@link buildManifest} records. */
export interface IManifestInput {
  readonly appVersion: string;
  readonly createdAt: string;
  readonly migrations: readonly string[];
  readonly database: IDigest;
  readonly keyring: IDigest;
}

/** The manifest of a new backup, as the bytes of `manifest.json`. */
export function buildManifest(input: IManifestInput): Buffer {
  const manifest: BackupManifest = backupManifestSchema.parse({
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: input.appVersion,
    createdAt: input.createdAt,
    migrations: [...input.migrations],
    entries: [
      {
        name: BACKUP_ENTRY_NAMES.database,
        size: input.database.size,
        sha256: input.database.sha256,
      },
      {
        name: BACKUP_ENTRY_NAMES.keyring,
        size: input.keyring.size,
        sha256: input.keyring.sha256,
      },
    ],
  });
  return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

/** Just enough of a manifest to tell a newer format from a broken one. */
const headerSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  formatVersion: z.int().positive(),
});

/**
 * Reads `manifest.json`.
 *
 * @throws AppError `BACKUP_TOO_NEW` for a newer format, `BACKUP_INVALID`
 *   when it is not a Spendfold manifest.
 */
export function parseManifest(bytes: Buffer): BackupManifest {
  let json: unknown;
  try {
    json = JSON.parse(bytes.toString("utf8"));
  } catch (error) {
    throw new AppError("BACKUP_INVALID", { cause: error });
  }
  const header = headerSchema.safeParse(json);
  if (!header.success) {
    throw new AppError("BACKUP_INVALID");
  }
  if (header.data.formatVersion > BACKUP_FORMAT_VERSION) {
    throw new AppError("BACKUP_TOO_NEW");
  }
  const manifest = backupManifestSchema.safeParse(json);
  if (!manifest.success) {
    throw new AppError("BACKUP_INVALID");
  }
  return manifest.data;
}

/**
 * Checks the backup against its manifest and this app: every data entry
 * has the recorded size and SHA-256, and its migrations are this app's or
 * fewer (an older backup is migrated when imported).
 *
 * @throws AppError `BACKUP_DAMAGED` when an entry differs from the
 *   manifest, `BACKUP_TOO_NEW` when the backup has migrations this app does
 *   not know, `BACKUP_INVALID` when they are from another line of the app.
 */
export function checkBackup(
  manifest: BackupManifest,
  entries: Readonly<Record<BackupDataEntry, IReadEntry>>,
  appMigrations: readonly string[]
): void {
  for (const recorded of manifest.entries) {
    const entry = entries[recorded.name];
    if (entry.size !== recorded.size || entry.sha256 !== recorded.sha256) {
      throw new AppError("BACKUP_DAMAGED");
    }
  }
  const fit = compareMigrations(manifest.migrations, appMigrations);
  if (fit === "newer") {
    throw new AppError("BACKUP_TOO_NEW");
  }
  if (fit === "foreign") {
    throw new AppError("BACKUP_INVALID");
  }
}
