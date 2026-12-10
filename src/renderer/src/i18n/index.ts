import i18next from "i18next";
import { initReactI18next } from "react-i18next";

import { createI18nOptions } from "../../../shared/i18n/resources.ts";

import type { Language } from "../../../shared/i18n/config.ts";
import type { i18n } from "i18next";

/**
 * Creates the renderer's i18next instance for react-i18next, with the
 * bundled translations, ready when this returns. The language comes from
 * main (`app:getInfo`), because language is app-wide (MASTERPLAN 2.4).
 */
export function createRendererI18n(language: Language): i18n {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init(createI18nOptions(language));
  return instance;
}
