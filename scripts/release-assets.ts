// CI only (release-rc.yml and release.yml): turns the downloaded
// `installers-<target>` artifacts into the flat list of release assets.
//
//   node scripts/release-assets.ts <downloads> <out> <version> <channel>
//
// It fails before anything is published when a target, an installer or its
// update metadata is missing, or when the metadata announces another
// version. It merges the two macOS metadata files (one per architecture)
// and writes SHA256SUMS.txt. The logic is in scripts/lib/release-assets.ts.
// Developer-only English output.
import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";

import { parse, stringify } from "yaml";

import { PACKAGE_TARGETS } from "./lib/ci-profile.ts";
import {
  checkArtifacts,
  checkVersions,
  formatChecksums,
  mergeMacUpdateInfo,
  toUpdateInfo,
  updateInfoFile,
} from "./lib/release-assets.ts";

import type { UpdateChannel } from "./lib/build-profile.ts";
import type { PackageTarget } from "./lib/ci-profile.ts";
import type { IUpdateInfo } from "./lib/release-assets.ts";

const CHECKSUMS = "SHA256SUMS.txt";

function parseChannel(value: string | undefined): UpdateChannel {
  if (value === "rc" || value === "latest") {
    return value;
  }
  throw new Error(`Unknown channel: ${String(value)}`);
}

async function listArtifacts(
  downloads: string
): Promise<Partial<Record<PackageTarget, string[]>>> {
  const listing: Partial<Record<PackageTarget, string[]>> = {};
  for (const target of PACKAGE_TARGETS) {
    try {
      listing[target] = await readdir(join(downloads, `installers-${target}`));
    } catch {
      // Missing: checkArtifacts reports it.
    }
  }
  return listing;
}

async function readUpdateInfo(path: string): Promise<IUpdateInfo> {
  return toUpdateInfo(parse(await readFile(path, "utf8")), path);
}

async function prepare(
  downloads: string,
  out: string,
  version: string,
  channel: UpdateChannel
): Promise<string[]> {
  const listing = await listArtifacts(downloads);
  const missing = checkArtifacts(listing, channel);
  if (missing.length > 0) {
    return missing;
  }
  await mkdir(out, { recursive: true });

  const macInfo = updateInfoFile(channel, "mac-arm64");
  const infos: Record<string, IUpdateInfo> = {};
  const copied = new Set<string>();
  for (const target of PACKAGE_TARGETS) {
    const dir = join(downloads, `installers-${target}`);
    for (const name of listing[target] ?? []) {
      if (name.endsWith(".yml")) {
        infos[`${target}/${name}`] = await readUpdateInfo(join(dir, name));
      }
      if (name === macInfo) {
        continue;
      }
      if (copied.has(name)) {
        return [`two targets uploaded ${name}`];
      }
      copied.add(name);
      await copyFile(join(dir, name), join(out, name));
    }
  }
  const versionProblems = checkVersions(infos, version);
  if (versionProblems.length > 0) {
    return versionProblems;
  }

  const merged = mergeMacUpdateInfo(
    await readUpdateInfo(join(downloads, "installers-mac-arm64", macInfo)),
    await readUpdateInfo(join(downloads, "installers-mac-x64", macInfo))
  );
  // Strings quoted, like electron-builder writes them: electron-updater
  // reads the file with js-yaml, whose default schema would turn an
  // unquoted releaseDate into a Date.
  await writeFile(
    join(out, macInfo),
    stringify(merged, {
      defaultStringType: "QUOTE_SINGLE",
      defaultKeyType: "PLAIN",
    })
  );

  const names = (await readdir(out)).filter((name) => name !== CHECKSUMS);
  const entries = await Promise.all(
    names.map(async (name) => ({
      name,
      sha256: createHash("sha256")
        .update(await readFile(join(out, name)))
        .digest("hex"),
    }))
  );
  await writeFile(join(out, CHECKSUMS), formatChecksums(entries));
  process.stdout.write(
    `Prepared ${String(names.length + 1)} assets for ${version} (${channel}):\n${[...names, CHECKSUMS].sort().join("\n")}\n`
  );
  return [];
}

try {
  const [downloads, out, version] = process.argv.slice(2);
  if (downloads === undefined || out === undefined || version === undefined) {
    throw new Error(
      "Usage: node scripts/release-assets.ts <downloads> <out> <version> <channel>"
    );
  }
  const problems = await prepare(
    downloads,
    out,
    version,
    parseChannel(process.argv[5])
  );
  if (problems.length > 0) {
    process.stderr.write(
      `Release assets are not ready:\n${problems.join("\n")}\n`
    );
    process.exitCode = 1;
  }
} catch (error) {
  process.stderr.write(
    `release-assets failed: ${error instanceof Error ? error.message : String(error)}\n`
  );
  process.exitCode = 1;
}
