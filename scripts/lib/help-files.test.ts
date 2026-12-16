import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { articleShape, checkHelpFiles } from "./help-files.ts";

const ENGLISH = "Intro\n\n## One\n\nSee [backup](help:backup).\n\n## Two\n";

let root = "";

async function writeArticle(
  language: string,
  name: string,
  content: string
): Promise<void> {
  await mkdir(join(root, language, "help"), { recursive: true });
  await writeFile(join(root, language, "help", name), content);
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "spendfold-help-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("articleShape", () => {
  it("counts the sections and lists the help links", () => {
    expect(
      articleShape(
        "## A\n### not counted\n[x](help:b) [y](help:a) [z](https://x.test)\n## B"
      )
    ).toStrictEqual({ sections: 2, links: ["a", "b"] });
  });
});

describe("checkHelpFiles", () => {
  it("passes when every language has the same articles", async () => {
    await writeArticle("en", "backup.md", ENGLISH);
    await writeArticle("en", "notes.txt", "ignored");
    await writeArticle("es", "backup.md", ENGLISH.replace("See", "Ver"));
    expect(await checkHelpFiles(root, ["en", "es"], "en")).toStrictEqual([]);
  });

  it("needs English articles", async () => {
    expect(await checkHelpFiles(root, ["en"], "en")).toStrictEqual([
      "locales/en/help: no help articles",
    ]);
    await mkdir(join(root, "en", "help"), { recursive: true });
    expect(await checkHelpFiles(root, ["en"], "en")).toStrictEqual([
      "locales/en/help: no help articles",
    ]);
  });

  it("reports missing, extra, empty and different articles", async () => {
    await writeArticle("en", "backup.md", ENGLISH);
    await writeArticle("en", "users.md", ENGLISH);
    await writeArticle("en", "setup.md", ENGLISH);
    await writeArticle("es", "backup.md", "## Only one\n");
    await writeArticle("es", "users.md", " \n");
    await writeArticle("es", "extra.md", ENGLISH);
    expect(await checkHelpFiles(root, ["en", "es", "fr"], "en")).toStrictEqual([
      "locales/es/help/extra.md: extra article",
      "locales/es/help/backup.md: 1 sections, expected 2",
      "locales/es/help/backup.md: help links [], expected [backup]",
      "locales/es/help/setup.md: missing article",
      "locales/es/help/users.md: empty article",
      "locales/fr/help: missing",
    ]);
  });
});
