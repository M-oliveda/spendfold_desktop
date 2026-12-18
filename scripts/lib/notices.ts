// Third-party notices for the About page (MASTERPLAN 4.9, 11): every
// package the app ships, with its license text, read at build time from
// package-lock.json and node_modules. Built on every build (owner decision,
// Phase 10), so a dependency upgrade can never leave a stale list.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import type { INotice } from "../../src/shared/notices.ts";
import type { Plugin } from "vite";

export type { INotice };

/**
 * Development dependencies that Vite bundles into the renderer, so they
 * ship even though npm calls them dev-only (MASTERPLAN 3: PDF.js).
 */
export const BUNDLED_DEV_PACKAGES: readonly string[] = ["pdfjs-dist"];

/**
 * The renderer module whose content the plugin replaces with the notices;
 * the file in the repository is an empty placeholder with the types.
 */
export const NOTICES_MODULE =
  "src/renderer/src/features/help/third-party-notices.ts";

interface ILockPackage {
  readonly version?: string;
  readonly license?: string;
  readonly dev?: boolean;
  /** Optional and needed only for development (such as `fsevents`). */
  readonly devOptional?: boolean;
}

const LICENSE_FILE = /^(?:licen[cs]e|copying)(?:[-.][\w.-]*)?$/iu;

/**
 * The license file of an installed package: its text, `null` when it has
 * none, or `undefined` when the package is not installed here (optional
 * packages for another OS are in the lockfile, not on disk).
 */
async function licenseText(
  directory: string
): Promise<string | null | undefined> {
  let names: string[];
  try {
    names = await readdir(directory);
  } catch {
    return undefined;
  }
  const file = names.filter((name) => LICENSE_FILE.test(name)).toSorted()[0];
  if (file === undefined) {
    return null;
  }
  return (await readFile(join(directory, file), "utf8")).trim();
}

/**
 * Lists the packages the app ships: the lockfile's non-development
 * packages that are installed, plus {@link BUNDLED_DEV_PACKAGES}, sorted by
 * name, each version once.
 *
 * @param root - The repository folder, with package-lock.json and
 *   node_modules.
 */
export async function collectNotices(
  root: string,
  bundledDevPackages: readonly string[] = BUNDLED_DEV_PACKAGES
): Promise<readonly INotice[]> {
  const lock = JSON.parse(
    await readFile(join(root, "package-lock.json"), "utf8")
  ) as { readonly packages: Readonly<Record<string, ILockPackage>> };
  const seen = new Set<string>();
  const notices: INotice[] = [];
  for (const [path, entry] of Object.entries(lock.packages)) {
    const marker = path.lastIndexOf("node_modules/");
    if (marker === -1) {
      continue;
    }
    const name = path.slice(marker + "node_modules/".length);
    const shipped =
      (entry.dev !== true && entry.devOptional !== true) ||
      bundledDevPackages.includes(name);
    const version = entry.version ?? "";
    const key = `${name}@${version}`;
    if (!shipped || seen.has(key)) {
      continue;
    }
    const directory = join(root, path);
    const text = await licenseText(directory);
    if (text === undefined) {
      continue;
    }
    seen.add(key);
    notices.push({
      name,
      version,
      license: entry.license ?? "UNKNOWN",
      text,
    });
  }
  return notices.toSorted(
    (left, right) =>
      left.name.localeCompare(right.name, "en") ||
      left.version.localeCompare(right.version, "en")
  );
}

/**
 * A Vite plugin that fills {@link NOTICES_MODULE} with the notices
 * (`export const THIRD_PARTY_NOTICES = [...]`), for the renderer build and
 * its tests.
 */
export function thirdPartyNoticesPlugin(root: string): Plugin {
  const target = join(root, NOTICES_MODULE).replaceAll("\\", "/");
  return {
    name: "spendfold-third-party-notices",
    enforce: "pre",
    async load(id) {
      if (id.replaceAll("\\", "/") !== target) {
        return undefined;
      }
      const notices = await collectNotices(root);
      return `export const THIRD_PARTY_NOTICES = ${JSON.stringify(notices)};`;
    },
  };
}
