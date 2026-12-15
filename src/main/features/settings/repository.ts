import { eq } from "drizzle-orm";

import { settings } from "../../db/schema.ts";

import type { DbExecutor } from "../../db/client.ts";

/** The settings row's only id (MASTERPLAN 4.3: a single row). */
const SETTINGS_ID = 1;

/** Defaults of a new data folder; Settings (Phase 9) changes them. */
export const DEFAULT_REPORT_TITLE = "Spendfold";

/** Auto-lock default, in minutes (MASTERPLAN 2.4). */
export const DEFAULT_AUTO_LOCK_MINUTES = 15;

/** What setup decides about the new data folder. */
export interface IInitialSettings {
  readonly currency: string;
  /** ISO 8601 UTC. */
  readonly now: string;
}

/** Writes the settings row of a new data folder. */
export function insertInitialSettings(
  db: DbExecutor,
  initial: IInitialSettings
): void {
  db.insert(settings)
    .values({
      id: SETTINGS_ID,
      currency: initial.currency,
      reportTitle: DEFAULT_REPORT_TITLE,
      autoLockMinutes: DEFAULT_AUTO_LOCK_MINUTES,
      updateCheckEnabled: true,
      updatedAt: initial.now,
    })
    .run();
}

/** Auto-lock in minutes, `null` when off (or when the row is missing). */
export function readAutoLockMinutes(db: DbExecutor): number | null {
  const row = db
    .select({ minutes: settings.autoLockMinutes })
    .from(settings)
    .where(eq(settings.id, SETTINGS_ID))
    .get();
  return row?.minutes ?? null;
}

/**
 * The title printed at the top of reports (MASTERPLAN 4.8).
 *
 * @throws Error when the settings row is missing, like {@link readCurrency}.
 */
export function readReportTitle(db: DbExecutor): string {
  const row = db
    .select({ title: settings.reportTitle })
    .from(settings)
    .where(eq(settings.id, SETTINGS_ID))
    .get();
  if (row === undefined) {
    throw new Error("The settings row is missing");
  }
  return row.title;
}

/**
 * The app-wide currency (D12).
 *
 * @throws Error when the settings row is missing: setup always writes it,
 *   so a folder without it is damaged.
 */
export function readCurrency(db: DbExecutor): string {
  const row = db
    .select({ currency: settings.currency })
    .from(settings)
    .where(eq(settings.id, SETTINGS_ID))
    .get();
  if (row === undefined) {
    throw new Error("The settings row is missing");
  }
  return row.currency;
}
