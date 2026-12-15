import fs from "node:fs";
import { join } from "node:path";

import { createSettingsService } from "../../../features/settings/service.ts";
import { createPreferencesStore } from "../../../lib/preferences.ts";

import type { ISeedContext } from "../run-seed.ts";

/** The seeded report title (MASTERPLAN 8.1 "Settings"). */
export const SEED_REPORT_TITLE = "Spendfold sample data";

/** The seeded auto-lock, in minutes. */
export const SEED_AUTO_LOCK_MINUTES = 15;

/**
 * The settings step (MASTERPLAN 8.1): the report title, auto-lock and update
 * check, through the settings service as `admin`, so it writes the settings
 * row, `preferences.json` and one audit event like the Settings screen. The
 * currency was set by the setup step. Local builds never check for updates
 * whatever the switch says (MASTERPLAN 4.12).
 */
export function seedSettings(context: ISeedContext): Promise<void> {
  createSettingsService({
    session: context.session,
    clock: context.clock,
    preferences: createPreferencesStore({
      file: join(context.dir, "preferences.json"),
      fs,
      logger: context.logger,
    }),
    updatesInThisBuild: false,
    dataFolder: context.dir,
    onAutoLockChanged: () => undefined,
  }).update({
    reportTitle: SEED_REPORT_TITLE,
    autoLockMinutes: SEED_AUTO_LOCK_MINUTES,
    updateCheck: true,
  });
  context.count("settings", 1);
  return Promise.resolve();
}
