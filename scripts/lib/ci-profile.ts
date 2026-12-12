import { nextRcNumber } from "./build-profile.ts";

import type { AppEnv } from "../../src/shared/schemas/app.ts";
import type { IBuildProfile } from "./build-profile.ts";

/** The GitHub Actions facts that choose a build's environment. */
export interface ICiContext {
  /** `GITHUB_EVENT_NAME`, such as `push` or `pull_request`. */
  readonly eventName: string;
  /** `GITHUB_REF`, such as `refs/heads/develop`. */
  readonly ref: string;
}

/**
 * The environment a CI run builds (MASTERPLAN 10.1): pull requests build
 * previews, `develop` development builds, `release/**` staging and `main`
 * production. Anything else (`hotfix/**`, a manual run) builds `local`: it is
 * packaged and smoke-tested but never delivered.
 */
export function appEnvForCi(context: ICiContext): AppEnv {
  if (context.eventName === "pull_request") {
    return "preview";
  }
  if (context.eventName !== "push") {
    return "local";
  }
  if (context.ref === "refs/heads/main") {
    return "production";
  }
  if (context.ref === "refs/heads/develop") {
    return "development";
  }
  return context.ref.startsWith("refs/heads/release/") ? "staging" : "local";
}

/** The numbers a CI build is stamped with (scripts/lib/build-profile.ts). */
export interface ICiNumbers {
  readonly runNumber?: number | undefined;
  readonly prNumber?: number | undefined;
  readonly rcNumber?: number | undefined;
}

/**
 * Picks the numbers an environment's version needs: previews take the pull
 * request and run numbers, development builds the run number, and staging
 * the next release candidate after the existing `v<version>-rc.<n>` tags.
 */
export function ciNumbers(
  appEnv: AppEnv,
  input: {
    readonly runNumber: number;
    readonly prNumber: number | undefined;
    readonly tags: readonly string[];
    readonly baseVersion: string;
  }
): ICiNumbers {
  switch (appEnv) {
    case "preview":
      return { runNumber: input.runNumber, prNumber: input.prNumber };
    case "development":
      return { runNumber: input.runNumber };
    case "staging":
      return { rcNumber: nextRcNumber(input.tags, input.baseVersion) };
    case "local":
    case "production":
      return {};
  }
}

/** How long CI keeps a build's installers, in days (MASTERPLAN 10.1). */
export function artifactRetentionDays(appEnv: AppEnv): number {
  switch (appEnv) {
    case "preview":
      return 14;
    case "development":
      return 30;
    case "local":
    case "staging":
    case "production":
      // Published by the release workflows in the same run, or not at all.
      return 7;
  }
}

/** The packaging targets CI builds, one runner each. */
export const PACKAGE_TARGETS = [
  "linux",
  "win",
  "mac-arm64",
  "mac-x64",
] as const;

/** One of {@link PACKAGE_TARGETS}. */
export type PackageTarget = (typeof PACKAGE_TARGETS)[number];

/**
 * Where electron-builder leaves the unpacked app of a target, relative to
 * the repository: the path the smoke test launches.
 */
export function unpackedAppPath(
  profile: IBuildProfile,
  target: PackageTarget
): string {
  switch (target) {
    case "linux":
      return `release/linux-unpacked/${profile.linuxName}`;
    case "win":
      return `release/win-unpacked/${profile.productName}.exe`;
    case "mac-arm64":
      return `release/mac-arm64/${profile.productName}.app`;
    case "mac-x64":
      return `release/mac/${profile.productName}.app`;
  }
}

/** The `app.asar` of a target's unpacked app, for the seed check. */
export function unpackedAsarPath(
  profile: IBuildProfile,
  target: PackageTarget
): string {
  switch (target) {
    case "linux":
      return "release/linux-unpacked/resources/app.asar";
    case "win":
      return "release/win-unpacked/resources/app.asar";
    case "mac-arm64":
    case "mac-x64":
      return `${unpackedAppPath(profile, target)}/Contents/Resources/app.asar`;
  }
}

/**
 * The `GITHUB_OUTPUT` lines for a profile: what the packaging jobs need.
 * Paths are a JSON map by target, read with `fromJSON` in the workflow.
 */
export function ciOutputs(
  profile: IBuildProfile,
  numbers: ICiNumbers
): string[] {
  const paths = (
    pathOf: (target: PackageTarget) => string
  ): Record<string, string> =>
    Object.fromEntries(
      PACKAGE_TARGETS.map((target) => [target, pathOf(target)])
    );
  return [
    `app_env=${profile.appEnv}`,
    `version=${profile.version}`,
    `run_number=${numbers.runNumber === undefined ? "" : String(numbers.runNumber)}`,
    `pr_number=${numbers.prNumber === undefined ? "" : String(numbers.prNumber)}`,
    `rc_number=${numbers.rcNumber === undefined ? "" : String(numbers.rcNumber)}`,
    `retention_days=${String(artifactRetentionDays(profile.appEnv))}`,
    `unpacked=${JSON.stringify(paths((target) => unpackedAppPath(profile, target)))}`,
    `asar=${JSON.stringify(paths((target) => unpackedAsarPath(profile, target)))}`,
  ];
}
