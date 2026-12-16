import { SUPPORTED_LANGUAGES } from "@shared/i18n/config.ts";

import { ARTICLE_TOPICS } from "./topics.ts";

import type { ArticleTopic } from "./topics.ts";
import type { Language } from "@shared/i18n/config.ts";

/** The Markdown of every article, by language. */
export type HelpArticles = Readonly<
  Record<Language, Readonly<Record<ArticleTopic, string>>>
>;

/**
 * Sorts the bundled Markdown files into articles by language and topic.
 * `npm run check:locales` makes sure every language has every article, so
 * a missing one is a build mistake.
 *
 * @param files - File contents by path, ending in `/<lang>/help/<topic>.md`.
 * @throws Error when a language lacks an article.
 */
export function buildArticles(
  files: Readonly<Record<string, string>>
): HelpArticles {
  // `…/es/help/backup.md` → `es/backup`; other paths match no article.
  const byKey = new Map(
    Object.entries(files).map(([path, content]) => [
      path.replace(/^.*\/([a-z]+)\/help\/([a-z-]+)\.md$/u, "$1/$2"),
      content,
    ])
  );
  const entries = SUPPORTED_LANGUAGES.map((language) => {
    const topics = ARTICLE_TOPICS.map((topic) => {
      const content = byKey.get(`${language}/${topic}`);
      if (content === undefined) {
        throw new Error(`Missing help article: ${language}/${topic}`);
      }
      return [topic, content] as const;
    });
    return [language, Object.fromEntries(topics)] as const;
  });
  return Object.fromEntries(entries) as HelpArticles;
}

/** Every help article, bundled: help works offline and before sign-in. */
export const HELP_ARTICLES: HelpArticles = buildArticles(
  import.meta.glob<string>("../../../../../locales/*/help/*.md", {
    query: "?raw",
    import: "default",
    eager: true,
  })
);
