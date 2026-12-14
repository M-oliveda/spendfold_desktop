import { resolveLanguage } from "../../../shared/i18n/config.ts";

import type {
  PreferencesUpdate,
  UiPreferences,
} from "../../../shared/schemas/preferences.ts";
import type { IPreferencesStore } from "../../lib/preferences.ts";

/** What {@link createPreferencesService} needs; Electron is injected. */
export interface IPreferencesServiceDeps {
  readonly store: IPreferencesStore;
  /** `app.getPreferredSystemLanguages()`. */
  readonly preferredLanguages: () => readonly string[];
  /**
   * Applies a change everywhere outside the store: `nativeTheme`, the main
   * process's language and menu, and the `preferences:changed` event. Runs
   * after every saved change, whoever made it.
   */
  readonly onChange: (next: UiPreferences, previous: UiPreferences) => void;
}

/** The app-wide preferences the renderer and the native menu change. */
export interface IPreferencesService {
  get: () => UiPreferences;
  /** Saves `patch` and applies it; returns the new preferences. */
  update: (patch: PreferencesUpdate) => UiPreferences;
}

/**
 * Creates the preferences service (MASTERPLAN 2.4: language and theme are
 * app-wide). The language is resolved on every read, so the OS language
 * applies until the user picks one. A change that saves nothing new does not
 * call `onChange`.
 */
export function createPreferencesService(
  deps: IPreferencesServiceDeps
): IPreferencesService {
  function get(): UiPreferences {
    const saved = deps.store.get();
    return {
      theme: saved.theme,
      language: saved.language ?? resolveLanguage(deps.preferredLanguages()),
      sidebarCollapsed: saved.sidebarCollapsed,
    };
  }

  return {
    get,
    update: (patch) => {
      const previous = get();
      // Zod's partial output allows `undefined` values; the store's patch
      // (with exactOptionalPropertyTypes) takes only the fields that are set.
      deps.store.update({
        ...(patch.theme === undefined ? {} : { theme: patch.theme }),
        ...(patch.language === undefined ? {} : { language: patch.language }),
        ...(patch.sidebarCollapsed === undefined
          ? {}
          : { sidebarCollapsed: patch.sidebarCollapsed }),
      });
      const next = get();
      if (
        next.theme !== previous.theme ||
        next.language !== previous.language ||
        next.sidebarCollapsed !== previous.sidebarCollapsed
      ) {
        deps.onChange(next, previous);
      }
      return next;
    },
  };
}
