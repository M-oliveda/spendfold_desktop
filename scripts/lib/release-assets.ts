import { PACKAGE_TARGETS } from "./ci-profile.ts";

import type { UpdateChannel } from "./build-profile.ts";
import type { PackageTarget } from "./ci-profile.ts";

/** The update metadata file a target publishes on a channel (`rc-mac.yml`). */
export function updateInfoFile(
  channel: UpdateChannel,
  target: PackageTarget
): string {
  switch (target) {
    case "win":
      return `${channel}.yml`;
    case "linux":
      return `${channel}-linux.yml`;
    case "mac-arm64":
    case "mac-x64":
      return `${channel}-mac.yml`;
  }
}

/** The installer extensions each target must upload. */
const INSTALLERS: Readonly<Record<PackageTarget, readonly string[]>> = {
  win: [".exe"],
  linux: [".AppImage", ".deb"],
  "mac-arm64": [".dmg", ".zip"],
  "mac-x64": [".dmg", ".zip"],
};

/**
 * Checks the downloaded `installers-<target>` artifacts before anything is
 * published: every target is there, with its installers and its update
 * metadata. A release always ships all three OS, so a missing macOS build
 * (advisory in CI) stops it here.
 *
 * @returns Each problem found; empty means complete.
 */
export function checkArtifacts(
  listing: Readonly<Partial<Record<PackageTarget, readonly string[]>>>,
  channel: UpdateChannel
): string[] {
  const problems: string[] = [];
  for (const target of PACKAGE_TARGETS) {
    const files = listing[target];
    if (files === undefined) {
      problems.push(`installers-${target} is missing`);
      continue;
    }
    const expected = [
      updateInfoFile(channel, target),
      ...INSTALLERS[target].map((extension) => `*${extension}`),
    ];
    for (const pattern of expected) {
      const found = pattern.startsWith("*")
        ? files.some((file) => file.endsWith(pattern.slice(1)))
        : files.includes(pattern);
      if (!found) {
        problems.push(`installers-${target} has no ${pattern}`);
      }
    }
  }
  return problems;
}

/** One file entry of electron-builder's update metadata. */
export interface IUpdateFile {
  readonly url: string;
  readonly sha512: string;
  readonly size: number;
  readonly blockMapSize?: number;
}

/** electron-builder's update metadata (`latest-mac.yml` and friends). */
export interface IUpdateInfo {
  readonly version: string;
  readonly files: readonly IUpdateFile[];
  readonly path: string;
  readonly sha512: string;
  readonly releaseDate: string;
}

function isUpdateFile(value: unknown): value is IUpdateFile {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "url") === "string" &&
    typeof Reflect.get(value, "sha512") === "string" &&
    typeof Reflect.get(value, "size") === "number"
  );
}

/**
 * Validates parsed update metadata.
 *
 * @throws Error naming the file when a field is missing or wrong.
 */
export function toUpdateInfo(value: unknown, name: string): IUpdateInfo {
  const field = (key: string): unknown =>
    typeof value === "object" && value !== null
      ? Reflect.get(value, key)
      : undefined;
  const files = field("files");
  if (
    typeof field("version") !== "string" ||
    typeof field("path") !== "string" ||
    typeof field("sha512") !== "string" ||
    typeof field("releaseDate") !== "string" ||
    !Array.isArray(files) ||
    !files.every(isUpdateFile)
  ) {
    throw new Error(`${name} is not electron-builder update metadata.`);
  }
  return value as IUpdateInfo;
}

/**
 * Merges the two macOS metadata files into one (both architectures build on
 * their own runner, and each writes `<channel>-mac.yml`). electron-updater
 * picks the file for its architecture from `files`; the top-level `path`
 * and `sha512` stay those of Apple Silicon.
 *
 * @throws Error when the versions differ.
 */
export function mergeMacUpdateInfo(
  arm64: IUpdateInfo,
  x64: IUpdateInfo
): IUpdateInfo {
  if (arm64.version !== x64.version) {
    throw new Error(
      `The macOS builds differ: ${arm64.version} and ${x64.version}.`
    );
  }
  const urls = new Set(arm64.files.map((file) => file.url));
  return {
    ...arm64,
    files: [...arm64.files, ...x64.files.filter((file) => !urls.has(file.url))],
    releaseDate:
      arm64.releaseDate > x64.releaseDate ? arm64.releaseDate : x64.releaseDate,
  };
}

/**
 * Checks that every metadata file announces the version being released.
 *
 * @returns Each mismatch; empty means they all match.
 */
export function checkVersions(
  infos: Readonly<Record<string, IUpdateInfo>>,
  version: string
): string[] {
  return Object.entries(infos)
    .filter(([, info]) => info.version !== version)
    .map(
      ([name, info]) => `${name} announces ${info.version}, expected ${version}`
    );
}

/** `SHA256SUMS.txt`: one `<hash>  <name>` line per asset, sorted by name. */
export function formatChecksums(
  entries: readonly { readonly name: string; readonly sha256: string }[]
): string {
  return [...entries]
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .map((entry) => `${entry.sha256}  ${entry.name}\n`)
    .join("");
}
