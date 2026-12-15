import { AUDIT_ENTITIES } from "../../../shared/audit.ts";
import { AppError } from "../../lib/app-error.ts";
import { recordAudit } from "../audit/repository.ts";
import {
  hasExpenses,
  readSettings,
  SETTINGS_ROW_ID,
  updateSettings,
} from "./repository.ts";

import type {
  SettingsUpdate,
  SettingsView,
} from "../../../shared/schemas/settings.ts";
import type { IClock } from "../../lib/clock.ts";
import type { IPreferencesStore } from "../../lib/preferences.ts";
import type { ISessionStore } from "../../session/session-store.ts";

/** What {@link createSettingsService} needs. */
export interface ISettingsServiceDeps {
  readonly session: ISessionStore;
  readonly clock: IClock;
  /**
   * `preferences.json`: the update switch lives there, because the check
   * runs at startup, before the database is unlocked (owner decision,
   * Phase 9).
   */
  readonly preferences: Pick<IPreferencesStore, "get" | "update">;
  /** Whether this build checks for updates at all (MASTERPLAN 4.12). */
  readonly updatesInThisBuild: boolean;
  /** The data folder's path (MASTERPLAN 4.4). */
  readonly dataFolder: string;
  /** Runs after auto-lock changes, so the new value applies at once. */
  readonly onAutoLockChanged: () => void;
}

/** App-wide settings (MASTERPLAN 4.6 `/settings`). */
export interface ISettingsService {
  /** `settings:get` (every role). */
  get: () => SettingsView;
  /** `settings:update` (admins; the router checks the role). */
  update: (patch: SettingsUpdate) => SettingsView;
}

/** Creates the settings service. Electron-free. */
export function createSettingsService(
  deps: ISettingsServiceDeps
): ISettingsService {
  function get(): SettingsView {
    const db = deps.session.db();
    const row = readSettings(db);
    return {
      currency: row.currency,
      currencyLocked: hasExpenses(db),
      reportTitle: row.reportTitle,
      autoLockMinutes: row.autoLockMinutes,
      updateCheck: {
        enabled: deps.preferences.get().updateCheck,
        activeInThisBuild: deps.updatesInThisBuild,
      },
      dataFolder: deps.dataFolder,
    };
  }

  return {
    get,
    update: (patch) => {
      const actor = deps.session.user();
      if (actor === undefined) {
        throw new AppError("SESSION_LOCKED");
      }
      const { updateCheck, ...row } = patch;
      deps.session.db().transaction((tx) => {
        const current = readSettings(tx);
        // MASTERPLAN 2.4: checked inside the transaction, so an expense
        // saved meanwhile cannot slip past the rule.
        if (
          row.currency !== undefined &&
          row.currency !== current.currency &&
          hasExpenses(tx)
        ) {
          throw new AppError("CURRENCY_IN_USE");
        }
        const now = deps.clock.now().toISOString();
        updateSettings(tx, row, now);
        recordAudit(tx, {
          userId: actor.id,
          action: "UPDATE",
          entity: AUDIT_ENTITIES.settings,
          entityId: SETTINGS_ROW_ID,
          at: now,
        });
        // Last inside the transaction: if the file cannot be written, the
        // database change rolls back with it.
        if (updateCheck !== undefined) {
          deps.preferences.update({ updateCheck });
        }
      });
      if (row.autoLockMinutes !== undefined) {
        deps.onAutoLockChanged();
      }
      return get();
    },
  };
}
