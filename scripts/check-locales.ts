// Fails when a translation file is missing, misses a key, has an empty or
// extra key, or a language folder is unexpected, and when a language's help
// articles differ from the English ones (MASTERPLAN 4.9). Runs with
// Node's type stripping: `npm run check:locales`. Developer-only English
// output, like the seed's.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import {
  DEFAULT_LANGUAGE,
  NAMESPACES,
  SUPPORTED_LANGUAGES,
} from "../src/shared/i18n/config.ts";
import { diffLocale } from "../src/shared/i18n/missing-keys.ts";
import { checkHelpFiles } from "./lib/help-files.ts";

const LOCALES_DIR = join(import.meta.dirname, "..", "locales");

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, "utf8")) as unknown;
}

async function main(): Promise<number> {
  const problems: string[] = [];
  const entries = await readdir(LOCALES_DIR, { withFileTypes: true });
  const folders = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const expected: readonly string[] = SUPPORTED_LANGUAGES;
  for (const folder of folders) {
    if (!expected.includes(folder)) {
      problems.push(`locales/${folder}: not a supported language`);
    }
  }

  for (const namespace of NAMESPACES) {
    const reference = await readJson(
      join(LOCALES_DIR, DEFAULT_LANGUAGE, `${namespace}.json`)
    );
    for (const language of SUPPORTED_LANGUAGES) {
      const file = `locales/${language}/${namespace}.json`;
      let candidate: unknown;
      try {
        candidate = await readJson(
          join(LOCALES_DIR, language, `${namespace}.json`)
        );
      } catch (error) {
        problems.push(
          `${file}: cannot be read (${error instanceof Error ? error.message : "unknown error"})`
        );
        continue;
      }
      const diff = diffLocale(reference, candidate);
      for (const kind of ["missing", "empty", "extra", "invalid"] as const) {
        for (const key of diff[kind]) {
          problems.push(`${file}: ${kind} key "${key}"`);
        }
      }
    }
  }

  problems.push(
    ...(await checkHelpFiles(
      LOCALES_DIR,
      SUPPORTED_LANGUAGES,
      DEFAULT_LANGUAGE
    ))
  );

  if (problems.length > 0) {
    process.stderr.write(`${problems.join("\n")}\n`);
    process.stderr.write(
      `check:locales failed with ${String(problems.length)} problem(s).\n`
    );
    return 1;
  }
  process.stdout.write(
    `check:locales passed: ${String(SUPPORTED_LANGUAGES.length)} languages × ${String(NAMESPACES.length)} namespaces and the help articles.\n`
  );
  return 0;
}

process.exitCode = await main();
