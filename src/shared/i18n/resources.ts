import enApp from "../../../locales/en/app.json" with { type: "json" };
import enCommon from "../../../locales/en/common.json" with { type: "json" };
import enErrors from "../../../locales/en/errors.json" with { type: "json" };
import enHelp from "../../../locales/en/help.json" with { type: "json" };
import esApp from "../../../locales/es/app.json" with { type: "json" };
import esCommon from "../../../locales/es/common.json" with { type: "json" };
import esErrors from "../../../locales/es/errors.json" with { type: "json" };
import esHelp from "../../../locales/es/help.json" with { type: "json" };
import frApp from "../../../locales/fr/app.json" with { type: "json" };
import frCommon from "../../../locales/fr/common.json" with { type: "json" };
import frErrors from "../../../locales/fr/errors.json" with { type: "json" };
import frHelp from "../../../locales/fr/help.json" with { type: "json" };
import ptApp from "../../../locales/pt/app.json" with { type: "json" };
import ptCommon from "../../../locales/pt/common.json" with { type: "json" };
import ptErrors from "../../../locales/pt/errors.json" with { type: "json" };
import ptHelp from "../../../locales/pt/help.json" with { type: "json" };
import { DEFAULT_LANGUAGE, NAMESPACES, SUPPORTED_LANGUAGES } from "./config.ts";

import type { Language, Namespace } from "./config.ts";

/** The English (source) translations, which define the keys. */
export const SOURCE_RESOURCES = {
  common: enCommon,
  app: enApp,
  errors: enErrors,
  help: enHelp,
} as const;

/** The translations of one language, by namespace. */
export type LanguageResources = Readonly<Record<Namespace, object>>;

/**
 * Every translation, bundled (MASTERPLAN 4.9): the files are small, and the
 * lock screen must be translated before anything could be loaded. Main and
 * the renderer share them.
 */
export const RESOURCES: Readonly<Record<Language, LanguageResources>> = {
  en: SOURCE_RESOURCES,
  es: { common: esCommon, app: esApp, errors: esErrors, help: esHelp },
  fr: { common: frCommon, app: frApp, errors: frErrors, help: frHelp },
  pt: { common: ptCommon, app: ptApp, errors: ptErrors, help: ptHelp },
};

/** i18next options shared by main and the renderer. */
export interface II18nOptions {
  readonly lng: Language;
  readonly fallbackLng: Language;
  readonly supportedLngs: readonly Language[];
  readonly ns: readonly Namespace[];
  readonly defaultNS: Namespace;
  readonly resources: Readonly<Record<Language, LanguageResources>>;
  readonly initAsync: false;
  readonly returnNull: false;
  readonly interpolation: { readonly escapeValue: false };
}

/**
 * Builds the i18next options for `language`. Resources are bundled, so
 * `initAsync: false` makes `init` finish synchronously. Escaping is off: React
 * escapes what it renders, and main builds menus and dialogs, not HTML.
 */
export function createI18nOptions(language: Language): II18nOptions {
  return {
    lng: language,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    ns: NAMESPACES,
    defaultNS: "common",
    resources: RESOURCES,
    initAsync: false,
    returnNull: false,
    interpolation: { escapeValue: false },
  };
}
