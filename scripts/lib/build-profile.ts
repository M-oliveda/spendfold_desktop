import type { AppEnv } from "../../src/shared/schemas/app.ts";

/** The production app ID (MASTERPLAN 10.1). */
export const BASE_APP_ID = "dev.moliveda.spendfold";

/** The production product name. */
export const BASE_PRODUCT_NAME = "Spendfold";

/** The production Linux executable and `.deb` package name. */
export const BASE_LINUX_NAME = "spendfold";

/** How each environment names its install (MASTERPLAN 4.4 and 10.1). */
const ENV_NAMES: Readonly<
  Record<AppEnv, { readonly suffix: string; readonly label: string }>
> = {
  local: { suffix: "local", label: "Local" },
  preview: { suffix: "preview", label: "Preview" },
  development: { suffix: "dev", label: "Dev" },
  staging: { suffix: "rc", label: "RC" },
  production: { suffix: "", label: "" },
};

/** The electron-updater channel a build publishes to. */
export type UpdateChannel = "latest" | "rc";

/** Everything that differs between the environments' installers. */
export interface IBuildProfile {
  readonly appEnv: AppEnv;
  /** The stamped version, for example `0.1.0-rc.2`. */
  readonly version: string;
  readonly appId: string;
  readonly productName: string;
  /** The Linux executable and `.deb` package name. */
  readonly linuxName: string;
  /** `undefined` for builds that never check for updates. */
  readonly updateChannel: UpdateChannel | undefined;
}

/** What {@link createBuildProfile} needs. */
export interface IBuildProfileInput {
  readonly appEnv: AppEnv;
  /** `package.json`'s version, `MAJOR.MINOR.PATCH`. */
  readonly baseVersion: string;
  /** The CI run number (preview and development). */
  readonly runNumber?: number | undefined;
  /** The pull request number (preview). */
  readonly prNumber?: number | undefined;
  /** The release candidate number (staging), from {@link nextRcNumber}. */
  readonly rcNumber?: number | undefined;
}

const PLAIN_VERSION = /^\d+\.\d+\.\d+$/;

function requirePositive(
  value: number | undefined,
  name: string,
  appEnv: AppEnv
): number {
  if (value === undefined || !Number.isInteger(value) || value < 1) {
    throw new Error(`A ${appEnv} build needs a positive ${name}.`);
  }
  return value;
}

function stampVersion(input: IBuildProfileInput): string {
  const { appEnv, baseVersion } = input;
  switch (appEnv) {
    case "local":
    case "production":
      return baseVersion;
    case "preview": {
      const pr = requirePositive(input.prNumber, "pull request number", appEnv);
      const run = requirePositive(input.runNumber, "run number", appEnv);
      return `${baseVersion}-pr.${String(pr)}.${String(run)}`;
    }
    case "development":
      return `${baseVersion}-dev.${String(requirePositive(input.runNumber, "run number", appEnv))}`;
    case "staging":
      return `${baseVersion}-rc.${String(requirePositive(input.rcNumber, "release candidate number", appEnv))}`;
  }
}

function updateChannelOf(appEnv: AppEnv): UpdateChannel | undefined {
  if (appEnv === "production") {
    return "latest";
  }
  return appEnv === "staging" ? "rc" : undefined;
}

/**
 * Builds the profile of one installer (MASTERPLAN 10.1): its stamped
 * version, and the app ID, product name and Linux names that let every
 * environment install beside production.
 *
 * @throws Error when the base version is not `MAJOR.MINOR.PATCH` or a number
 *   the environment needs is missing.
 */
export function createBuildProfile(input: IBuildProfileInput): IBuildProfile {
  if (!PLAIN_VERSION.test(input.baseVersion)) {
    throw new Error(
      `The package version must be MAJOR.MINOR.PATCH, not ${input.baseVersion}.`
    );
  }
  const { suffix, label } = ENV_NAMES[input.appEnv];
  return {
    appEnv: input.appEnv,
    version: stampVersion(input),
    appId: suffix === "" ? BASE_APP_ID : `${BASE_APP_ID}.${suffix}`,
    productName:
      label === "" ? BASE_PRODUCT_NAME : `${BASE_PRODUCT_NAME} ${label}`,
    linuxName: suffix === "" ? BASE_LINUX_NAME : `${BASE_LINUX_NAME}-${suffix}`,
    updateChannel: updateChannelOf(input.appEnv),
  };
}

/**
 * The next release candidate number for `baseVersion`: one more than the
 * highest `v<baseVersion>-rc.<n>` among `tags`, or 1.
 */
export function nextRcNumber(
  tags: readonly string[],
  baseVersion: string
): number {
  const prefix = `v${baseVersion}-rc.`;
  let highest = 0;
  for (const tag of tags) {
    const name = tag.replace(/^refs\/tags\//, "");
    if (name.startsWith(prefix)) {
      const rest = name.slice(prefix.length);
      if (/^\d+$/.test(rest)) {
        highest = Math.max(highest, Number(rest));
      }
    }
  }
  return highest + 1;
}

function optionalNumber(value: string | undefined): number | undefined {
  return value === undefined || value === "" ? undefined : Number(value);
}

/**
 * Reads a build's numbers from the environment, as CI sets them:
 * `BUILD_RUN_NUMBER`, `BUILD_PR_NUMBER` and `BUILD_RC_NUMBER`.
 * {@link createBuildProfile} checks that the environment has the ones it
 * needs.
 */
export function profileInputFromEnv(
  appEnv: AppEnv,
  baseVersion: string,
  env: Readonly<Record<string, string | undefined>>
): IBuildProfileInput {
  return {
    appEnv,
    baseVersion,
    runNumber: optionalNumber(env.BUILD_RUN_NUMBER),
    prNumber: optionalNumber(env.BUILD_PR_NUMBER),
    rcNumber: optionalNumber(env.BUILD_RC_NUMBER),
  };
}

/**
 * The electron-builder `-c.*` overrides for a profile. `extraMetadata` also
 * changes the packaged `package.json`, so `app.getVersion()` and
 * `app.getName()` (and with it Electron's profile folder) follow the profile.
 */
export function electronBuilderOverrides(profile: IBuildProfile): string[] {
  const args = [
    `-c.extraMetadata.version=${profile.version}`,
    `-c.extraMetadata.productName=${profile.productName}`,
    `-c.appId=${profile.appId}`,
    `-c.productName=${profile.productName}`,
    `-c.linux.executableName=${profile.linuxName}`,
    `-c.deb.packageName=${profile.linuxName}`,
  ];
  if (profile.updateChannel !== undefined) {
    args.push(`-c.publish.channel=${profile.updateChannel}`);
  }
  return args;
}
