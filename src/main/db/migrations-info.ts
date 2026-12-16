import { readFileSync } from "node:fs";
import { join } from "node:path";

import { z } from "../../shared/zod.ts";

// The schema version a backup records (MASTERPLAN 4.10): the tags of the
// generated migrations, read from drizzle-kit's journal. An open database
// always has every migration of this app applied (`openDatabase`).

const journalSchema = z.object({
  entries: z.array(z.object({ idx: z.int(), tag: z.string().min(1) })).min(1),
});

/**
 * The app's migration tags, oldest first (`drizzle/meta/_journal.json`).
 *
 * @throws Error when the journal is missing or damaged: the app ships it,
 *   so this is a broken install.
 */
export function readMigrationTags(migrationsFolder: string): string[] {
  const journal = journalSchema.parse(
    JSON.parse(
      readFileSync(join(migrationsFolder, "meta", "_journal.json"), "utf8")
    )
  );
  return journal.entries
    .toSorted((a, b) => a.idx - b.idx)
    .map((entry) => entry.tag);
}

/** How a backup's migrations compare with the app's. */
export type SchemaFit = "same" | "older" | "newer" | "foreign";

/**
 * Compares a backup's migrations with the app's. An older backup is the
 * app's list cut short (it is migrated on import); a newer one has more
 * (refused); anything else comes from another line of the app.
 */
export function compareMigrations(
  backup: readonly string[],
  app: readonly string[]
): SchemaFit {
  const shared = Math.min(backup.length, app.length);
  for (let index = 0; index < shared; index += 1) {
    if (backup[index] !== app[index]) {
      return "foreign";
    }
  }
  if (backup.length === app.length) {
    return "same";
  }
  return backup.length < app.length ? "older" : "newer";
}
