// Checks the help articles (MASTERPLAN 4.9): `locales/<lang>/help/*.md`
// must hold the same articles in every language, none empty, each with the
// same number of sections and the same help links as the English source,
// so a translation cannot silently drop a section or a link.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

/** What the check needs to know about one article. */
export interface IArticleShape {
  /** `## ` headings; articles start at h2 (the page's title is h1). */
  readonly sections: number;
  /** The targets of its `help:` links, sorted. */
  readonly links: readonly string[];
}

/** The sections and help links of an article's Markdown. */
export function articleShape(markdown: string): IArticleShape {
  const sections = markdown
    .split("\n")
    .filter((line) => line.startsWith("## ")).length;
  const links = [...markdown.matchAll(/\]\(help:([^)\s]+)\)/gu)]
    .flatMap((match) => match.slice(1, 2))
    .toSorted();
  return { sections, links };
}

async function readArticles(
  folder: string
): Promise<ReadonlyMap<string, string> | undefined> {
  let names: string[];
  try {
    names = await readdir(folder);
  } catch {
    return undefined;
  }
  const articles = new Map<string, string>();
  for (const name of names.filter((file) => file.endsWith(".md")).toSorted()) {
    articles.set(name, await readFile(join(folder, name), "utf8"));
  }
  return articles;
}

/**
 * Compares every language's help articles with the source language's.
 *
 * @param localesDir - The `locales/` folder.
 * @returns One line per problem, empty when all is well.
 */
export async function checkHelpFiles(
  localesDir: string,
  languages: readonly string[],
  source: string
): Promise<readonly string[]> {
  const reference = await readArticles(join(localesDir, source, "help"));
  if (reference === undefined || reference.size === 0) {
    return [`locales/${source}/help: no help articles`];
  }
  const problems: string[] = [];
  for (const language of languages) {
    const folder = `locales/${language}/help`;
    const articles = await readArticles(join(localesDir, language, "help"));
    if (articles === undefined) {
      problems.push(`${folder}: missing`);
      continue;
    }
    for (const name of articles.keys()) {
      if (!reference.has(name)) {
        problems.push(`${folder}/${name}: extra article`);
      }
    }
    for (const [name, english] of reference) {
      const markdown = articles.get(name);
      if (markdown === undefined) {
        problems.push(`${folder}/${name}: missing article`);
        continue;
      }
      if (markdown.trim() === "") {
        problems.push(`${folder}/${name}: empty article`);
        continue;
      }
      const expected = articleShape(english);
      const actual = articleShape(markdown);
      if (actual.sections !== expected.sections) {
        problems.push(
          `${folder}/${name}: ${String(actual.sections)} sections, expected ${String(expected.sections)}`
        );
      }
      if (actual.links.join(" ") !== expected.links.join(" ")) {
        problems.push(
          `${folder}/${name}: help links [${actual.links.join(", ")}], expected [${expected.links.join(", ")}]`
        );
      }
    }
  }
  return problems;
}
