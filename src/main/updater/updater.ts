import { releasePageUrl } from "./policy.ts";

import type { ILogger } from "../lib/logger.ts";
import type { IUpdatePolicy } from "./policy.ts";

/** What the controller reads from electron-updater's update info. */
export interface IUpdateInfoLike {
  readonly version: string;
}

/**
 * The part of electron-updater's `autoUpdater` the controller uses, so it
 * runs in plain Node tests with a fake.
 */
export interface IUpdater {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  allowPrerelease: boolean;
  channel: string | null;
  logger: unknown;
  on: ((
    event: "update-available" | "update-downloaded",
    listener: (info: IUpdateInfoLike) => void
  ) => unknown) &
    ((event: "error", listener: (error: Error) => void) => unknown);
  checkForUpdates: () => Promise<unknown>;
  quitAndInstall: () => void;
}

/** A question for the user, shown as a native message box. */
export interface IUpdatePrompt {
  readonly message: string;
  readonly detail: string;
  /** The first button is the default, the last one cancels. */
  readonly buttons: readonly [string, string];
}

/** Translates an `app` namespace key (the main process's i18next). */
export type Translate = (
  key: string,
  values?: Readonly<Record<string, string>>
) => string;

/** What {@link startUpdater} needs. */
export interface IStartUpdaterDeps {
  /**
   * electron-updater's `autoUpdater`, read only when the policy is not
   * `off`: reading it creates the platform's updater.
   */
  readonly getUpdater: () => IUpdater;
  readonly policy: IUpdatePolicy;
  /** Shows the prompt; resolves with the index of the button chosen. */
  readonly ask: (prompt: IUpdatePrompt) => Promise<number>;
  /** Opens an allow-listed page in the system browser. */
  readonly openExternal: (url: string) => Promise<void>;
  readonly t: Translate;
  readonly logger: ILogger;
}

/** The button that accepts a prompt. */
const ACCEPT = 0;

/**
 * Checks for an update once, as the policy says (MASTERPLAN 4.12, D25).
 * Nothing is installed without the user's agreement: in `auto` mode the
 * download runs in the background, then the user picks "Restart now" or
 * "Install when I quit". In `notify` mode the user can open the release
 * page. Failures (offline, GitHub unreachable) are logged, never shown.
 *
 * electron-updater's own logger is turned off: its messages include the
 * update cache path, which contains the OS user name (MASTERPLAN 4.11).
 */
export async function startUpdater(deps: IStartUpdaterDeps): Promise<void> {
  const { policy, ask, t, logger } = deps;
  if (policy.mode === "off") {
    logger.info("update check off");
    return;
  }
  const updater = deps.getUpdater();
  updater.logger = null;
  updater.autoDownload = policy.mode === "auto";
  updater.autoInstallOnAppQuit = false;
  updater.allowPrerelease = policy.allowPrerelease;
  updater.channel = policy.channel;

  updater.on("update-available", (info) => {
    logger.info("update available", {
      version: info.version,
      mode: policy.mode,
    });
    if (policy.mode === "notify") {
      void notify(deps, info.version);
    }
  });
  updater.on("update-downloaded", (info) => {
    logger.info("update downloaded", { version: info.version });
    void ask({
      message: t("updater.downloaded.message", { version: info.version }),
      detail: t("updater.downloaded.detail"),
      buttons: [
        t("updater.downloaded.restart"),
        t("updater.downloaded.onQuit"),
      ],
    }).then((choice) => {
      if (choice === ACCEPT) {
        updater.quitAndInstall();
      } else {
        updater.autoInstallOnAppQuit = true;
      }
    });
  });
  updater.on("error", (error) => {
    logger.warn("update check failed", { error });
  });

  logger.info("checking for updates", {
    mode: policy.mode,
    channel: policy.channel,
  });
  try {
    await updater.checkForUpdates();
  } catch {
    // electron-updater also emits "error", which is logged above.
  }
}

async function notify(deps: IStartUpdaterDeps, version: string): Promise<void> {
  const { ask, openExternal, t, logger } = deps;
  const url = releasePageUrl(version);
  if (url === undefined) {
    logger.warn("update has an unexpected version", { version });
    return;
  }
  const choice = await ask({
    message: t("updater.available.message", { version }),
    detail: t("updater.available.detail"),
    buttons: [t("updater.available.open"), t("updater.later")],
  });
  if (choice === ACCEPT) {
    try {
      await openExternal(url);
    } catch (error) {
      logger.warn("could not open the release page", { error });
    }
  }
}
