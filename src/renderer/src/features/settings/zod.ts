import { currencySchema } from "@shared/currencies.ts";
import { signInSchema } from "@shared/schemas/auth.ts";
import {
  AUTO_LOCK_MAX_MINUTES,
  AUTO_LOCK_MIN_MINUTES,
  reportTitleSchema,
} from "@shared/schemas/settings.ts";
import { z } from "@shared/zod.ts";

import type { SettingsUpdate, SettingsView } from "@shared/schemas/settings.ts";

// Form schemas of the Settings screen (deviation V8): the shared
// `settingsUpdateSchema` checks the values again in main.

/** Whole minutes from 1 to 120, as typed. */
function autoLockMinutes(text: string): number | undefined {
  const minutes = /^\d{1,3}$/u.test(text.trim()) ? Number(text) : Number.NaN;
  return minutes >= AUTO_LOCK_MIN_MINUTES && minutes <= AUTO_LOCK_MAX_MINUTES
    ? minutes
    : undefined;
}

/** The app settings form (admins): auto-lock is a switch and a minutes field. */
export const appSettingsFormSchema = z
  .object({
    currency: currencySchema,
    reportTitle: reportTitleSchema,
    autoLockEnabled: z.boolean(),
    autoLockMinutes: z.string(),
    updateCheck: z.boolean(),
  })
  .refine(
    (value) =>
      !value.autoLockEnabled ||
      autoLockMinutes(value.autoLockMinutes) !== undefined,
    { error: "autoLockRange", path: ["autoLockMinutes"] }
  )
  .transform((value): SettingsUpdate => ({
    currency: value.currency,
    reportTitle: value.reportTitle,
    // The refinement above checked the minutes when auto-lock is on.
    autoLockMinutes: value.autoLockEnabled
      ? Number(value.autoLockMinutes.trim())
      : null,
    updateCheck: value.updateCheck,
  }));

/** What the app settings form holds. */
export type AppSettingsFormValues = z.input<typeof appSettingsFormSchema>;

/** The form's values for the saved settings. */
export function appSettingsFormValues(
  settings: SettingsView
): AppSettingsFormValues {
  return {
    currency: settings.currency,
    reportTitle: settings.reportTitle,
    autoLockEnabled: settings.autoLockMinutes !== null,
    autoLockMinutes: String(settings.autoLockMinutes ?? 15),
    updateCheck: settings.updateCheck.enabled,
  };
}

/**
 * The account that unlocks an imported backup: the shared sign-in fields
 * (owner decision, Phase 9: an active administrator of the backup).
 */
export const backupAccountFormSchema = signInSchema;

/** What the import dialog's form holds. */
export type BackupAccountValues = z.input<typeof backupAccountFormSchema>;
