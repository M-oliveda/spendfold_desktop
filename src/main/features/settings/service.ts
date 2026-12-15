import { readCurrency } from "./repository.ts";

import type { SettingsView } from "../../../shared/schemas/settings.ts";
import type { ISessionStore } from "../../session/session-store.ts";

/** What {@link createSettingsService} needs. */
export interface ISettingsServiceDeps {
  readonly session: ISessionStore;
}

/** Settings every role may read; Phase 9 adds changing them. */
export interface ISettingsService {
  get: () => SettingsView;
}

/** Creates the settings service. Electron-free. */
export function createSettingsService(
  deps: ISettingsServiceDeps
): ISettingsService {
  return {
    get: () => ({ currency: readCurrency(deps.session.db()) }),
  };
}
