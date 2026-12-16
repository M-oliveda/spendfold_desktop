/** One page or entry the help search looks through. */
export interface IHelpDocument {
  /** Where the result leads, such as `/help/backup`. */
  readonly path: string;
  readonly title: string;
  /** Shown under the title in the results. */
  readonly summary: string;
  /** Plain text searched besides the title and summary. */
  readonly body: string;
}

/**
 * Turns Markdown into the plain words a search needs: no markup, link
 * targets or code fences, only their text.
 */
export function markdownToText(markdown: string): string {
  return markdown
    .replace(/\[(?<text>[^\]]*)\]\([^)]*\)/gu, "$<text>")
    .replace(/[`*_#>|]/gu, " ")
    .replace(/^\s*(?:[-+]|\d+\.)\s+/gmu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

/**
 * Folds text for matching in any of the four languages: lower case in the
 * UI language, and accents removed, so “educacion” finds “Educación”.
 */
export function foldForSearch(text: string, language: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase(language);
}

/**
 * Finds the documents that hold every word of `query` (owner decision,
 * Phase 10: no search library). Documents whose title matches come first;
 * otherwise the help's own order is kept.
 */
export function searchHelp(
  documents: readonly IHelpDocument[],
  query: string,
  language: string
): readonly IHelpDocument[] {
  const words = foldForSearch(query, language).split(/\s+/u).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  const scored = documents.flatMap((document, index) => {
    const title = foldForSearch(document.title, language);
    const all = foldForSearch(
      `${document.title} ${document.summary} ${document.body}`,
      language
    );
    if (!words.every((word) => all.includes(word))) {
      return [];
    }
    const titleWords = words.filter((word) => title.includes(word)).length;
    return [{ document, index, titleWords }];
  });
  scored.sort(
    (left, right) =>
      right.titleWords - left.titleWords || left.index - right.index
  );
  return scored.map((entry) => entry.document);
}
