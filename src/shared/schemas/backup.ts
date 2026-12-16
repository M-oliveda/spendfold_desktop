import { z } from "../zod.ts";
import { signInSchema } from "./auth.ts";

// Backup export and import (MASTERPLAN 4.10, D21; owner decisions, Phase 9;
// ADR 0010). A backup is a zip with three stored entries: the manifest, an
// encrypted copy of the database and the keyring. Nothing in it is in clear.

/** What the manifest says the file is. */
export const BACKUP_FORMAT = "spendfold-backup";

/** The manifest's format version; a newer one is refused. */
export const BACKUP_FORMAT_VERSION = 1;

/** The file extension of a backup. */
export const BACKUP_EXTENSION = "spendfold";

/** The zip entries, in the order they are written. */
export const BACKUP_ENTRY_NAMES = {
  manifest: "manifest.json",
  database: "spendfold.db",
  keyring: "keyring.json",
} as const;

/** A data entry of a backup (the manifest describes the other two). */
export const backupDataEntrySchema = z.enum([
  BACKUP_ENTRY_NAMES.database,
  BACKUP_ENTRY_NAMES.keyring,
]);

/** A data entry's name. */
export type BackupDataEntry = z.infer<typeof backupDataEntrySchema>;

/** One data entry: its name, size in bytes and SHA-256 (hex). */
const manifestEntrySchema = z.strictObject({
  name: backupDataEntrySchema,
  size: z.int().min(0),
  sha256: z.string().regex(/^[0-9a-f]{64}$/u),
});

/** `manifest.json`. */
export const backupManifestSchema = z.strictObject({
  format: z.literal(BACKUP_FORMAT),
  formatVersion: z.literal(BACKUP_FORMAT_VERSION),
  /** The Spendfold version that wrote it. */
  appVersion: z.string().min(1).max(64),
  /** ISO 8601 UTC. */
  createdAt: z.iso.datetime(),
  /** The migrations the database has, oldest first (`drizzle/` tags). */
  migrations: z.array(z.string().min(1).max(128)).min(1).max(10_000),
  entries: z
    .array(manifestEntrySchema)
    .length(2)
    .refine(
      (entries) => new Set(entries.map((entry) => entry.name)).size === 2
    ),
});

/** `manifest.json`. */
export type BackupManifest = z.infer<typeof backupManifestSchema>;

/** A staged backup, waiting for the import's password. */
export const backupTokenSchema = z.string().regex(/^[0-9a-f]{32}$/u);

/** `backup:inspect`: the file chosen, checked and staged, or nothing. */
export const backupInspectResultSchema = z.discriminatedUnion("canceled", [
  z.strictObject({ canceled: z.literal(true) }),
  z.strictObject({
    canceled: z.literal(false),
    token: backupTokenSchema,
    createdAt: z.iso.datetime(),
    appVersion: z.string(),
    /** The size of the backup file, in bytes. */
    sizeBytes: z.int().min(0),
  }),
]);

/** What `backup:inspect` answers. */
export type BackupInspectResult = z.infer<typeof backupInspectResultSchema>;

/**
 * `backup:import`: an active administrator's username and password **in
 * the backup** (owner decision, Phase 9), which also proves it opens.
 */
export const backupImportSchema = z.strictObject({
  token: backupTokenSchema,
  ...signInSchema.shape,
});

/** A backup import request. */
export type BackupImportInput = z.input<typeof backupImportSchema>;

/** `backup:discard`: forget a staged backup. */
export const backupDiscardSchema = z.strictObject({
  token: backupTokenSchema,
});
