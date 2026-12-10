import i18next from "i18next";

import { createI18nOptions } from "../../shared/i18n/resources.ts";

import type { Language } from "../../shared/i18n/config.ts";
import type { i18n } from "i18next";

/**
 * Creates the main process's own i18next instance (menus, dialogs, reports;
 * MASTERPLAN 4.9) with the bundled translations. It is ready when this
 * returns: the resources are bundled and `initAsync` is off.
 */
export function createMainI18n(language: Language): i18n {
  const instance = i18next.createInstance();
  void instance.init(createI18nOptions(language));
  return instance;
}
