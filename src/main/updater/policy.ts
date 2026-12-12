import { EXTERNAL_URL_PREFIX } from "../app/security.ts";

import type { AppEnv } from "../../shared/schemas/app.ts";
import type { Platform } from "../features/app/service.ts";

/**
 * How the app handles updates (MASTERPLAN 4.12, D25):
 * - `off`: never checks (unpackaged, local, preview and development builds,
 *   or the user turned the check off);
 * - `auto`: downloads in the background and installs once the user agrees
 *   (Windows NSIS and Linux AppImage);
 * - `notify`: only says a new version exists and links to the release page
 *   (macOS, unsigned builds cannot update themselves, and `.deb`).
 */
export type UpdateMode = "off" | "auto" | "notify";

/** What {@link updatePolicy} decides from. */
export interface IUpdatePolicyInput {
  readonly appEnv: AppEnv;
  readonly platform: Platform;
  /** `app.isPackaged`: a development run never checks. */
  readonly isPackaged: boolean;
  /** Whether the AppImage runtime started the app (`APPIMAGE` is set). */
  readonly isAppImage: boolean;
  /** The user's `updateCheck` preference (MASTERPLAN 2.4). */
  readonly updateCheck: boolean;
}

/** How the updater is configured. */
export interface IUpdatePolicy {
  readonly mode: UpdateMode;
  /**
   * The electron-updater channel: staging follows `rc` pre-releases (O3),
   * production only stable releases.
   */
  readonly channel: "rc" | "latest";
  readonly allowPrerelease: boolean;
}

/** Decides whether and how this build checks for updates. */
export function updatePolicy(input: IUpdatePolicyInput): IUpdatePolicy {
  const staging = input.appEnv === "staging";
  const channel = staging ? "rc" : "latest";
  const delivered = staging || input.appEnv === "production";
  if (!input.isPackaged || !delivered || !input.updateCheck) {
    return { mode: "off", channel, allowPrerelease: staging };
  }
  const canInstall =
    input.platform === "win32" ||
    (input.platform === "linux" && input.isAppImage);
  return {
    mode: canInstall ? "auto" : "notify",
    channel,
    allowPrerelease: staging,
  };
}

/** Versions as electron-builder stamps them (scripts/lib/build-profile.ts). */
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/;

/**
 * The GitHub release page of `version`, inside the allow-listed repository
 * (MASTERPLAN 4.1), or `undefined` when the version is not one the release
 * workflows publish (the value comes from the network).
 */
export function releasePageUrl(version: string): string | undefined {
  return VERSION.test(version)
    ? `${EXTERNAL_URL_PREFIX}/releases/tag/v${version}`
    : undefined;
}
