import { currencySchema } from "../currencies.ts";
import { z } from "../zod.ts";

// App-wide settings (MASTERPLAN 4.3 `settings`, 4.6 `/settings`). Every
// role reads them; only admins change them (owner decision, Phase 9).

/** Auto-lock bounds in minutes (MASTERPLAN 2.4); the database checks them too. */
export const AUTO_LOCK_MIN_MINUTES = 1;
export const AUTO_LOCK_MAX_MINUTES = 120;

/** The longest report title, in characters. */
export const REPORT_TITLE_MAX_LENGTH = 100;

/** Auto-lock in minutes, `null` when off. */
export const autoLockMinutesSchema = z
  .int({ error: "autoLockRange" })
  .min(AUTO_LOCK_MIN_MINUTES, { error: "autoLockRange" })
  .max(AUTO_LOCK_MAX_MINUTES, { error: "autoLockRange" })
  .nullable();

/** The title printed at the top of reports (MASTERPLAN 4.8). */
export const reportTitleSchema = z
  .string()
  .trim()
  .min(1, { error: "required" })
  .max(REPORT_TITLE_MAX_LENGTH, { error: "reportTitleTooLong" });

/** `settings:get`: what every role may read. */
export const settingsViewSchema = z.strictObject({
  /** ISO 4217; amounts are stored in its minor unit (D12). */
  currency: currencySchema,
  /**
   * The currency cannot change once an expense exists (MASTERPLAN 2.4):
   * a stored minor unit means something else in another currency.
   */
  currencyLocked: z.boolean(),
  reportTitle: z.string(),
  autoLockMinutes: autoLockMinutesSchema,
  updateCheck: z.strictObject({
    /** The switch, saved in `preferences.json` (owner decision, Phase 9). */
    enabled: z.boolean(),
    /** Whether this build checks at all (MASTERPLAN 4.12). */
    activeInThisBuild: z.boolean(),
  }),
  /** The data folder's path, shown on screen only (MASTERPLAN 4.4). */
  dataFolder: z.string().min(1),
});

/** The settings every role may read. */
export type SettingsView = z.infer<typeof settingsViewSchema>;

/** `settings:update` (admins): one or more settings, nothing else. */
export const settingsUpdateSchema = z
  .strictObject({
    currency: currencySchema.optional(),
    reportTitle: reportTitleSchema.optional(),
    autoLockMinutes: autoLockMinutesSchema.optional(),
    updateCheck: z.boolean().optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, {
    error: "Nothing to update",
  });

/** A change to the settings. */
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>;
