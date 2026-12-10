/** UI languages (D4). The first one is the default. */
export const SUPPORTED_LANGUAGES = ["en", "es", "fr", "pt"] as const;

/** A UI language. */
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/** The language used when the OS language is not supported. */
export const DEFAULT_LANGUAGE: Language = "en";

/** Translation files per language: `locales/<lang>/<namespace>.json`. */
export const NAMESPACES = ["common", "app", "errors", "help"] as const;

/** A translation namespace. */
export type Namespace = (typeof NAMESPACES)[number];

function isLanguage(value: string): value is Language {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/**
 * Picks the UI language from the OS's preferred locales (MASTERPLAN 2.4):
 * the first one whose language is supported, else English. Region and
 * script are ignored (`pt-BR` and `pt-PT` both give `pt`), and malformed
 * tags are skipped.
 *
 * @param preferred - BCP 47 tags, most preferred first, such as
 *   `app.getPreferredSystemLanguages()`.
 */
export function resolveLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    let language: string;
    try {
      language = new Intl.Locale(tag).language;
    } catch {
      continue;
    }
    if (isLanguage(language)) {
      return language;
    }
  }
  return DEFAULT_LANGUAGE;
}
