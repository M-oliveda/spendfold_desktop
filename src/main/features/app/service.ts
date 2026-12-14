import { toRegionalLocale } from "../../../shared/dates.ts";
import { resolveLanguage } from "../../../shared/i18n/config.ts";

import type { Language } from "../../../shared/i18n/config.ts";
import type {
  AppEnv,
  AppInfo,
  PLATFORMS,
} from "../../../shared/schemas/app.ts";

/** An operating system Spendfold runs on. */
export type Platform = (typeof PLATFORMS)[number];

/** What {@link createAppService} needs; Electron values are injected. */
export interface IAppServiceDeps {
  readonly version: string;
  readonly appEnv: AppEnv;
  readonly platform: Platform;
  /** The saved language, or `undefined` until the user picks one. */
  readonly savedLanguage: () => Language | undefined;
  /** `app.getPreferredSystemLanguages()`. */
  readonly preferredLanguages: () => readonly string[];
  /** `app.getSystemLocale()`: the OS regional format (D13). */
  readonly regionalLocale: () => string;
}

/** Facts about the running app. */
export interface IAppService {
  getInfo: () => AppInfo;
}

/**
 * Creates the app service. The UI language is the saved preference, else the
 * OS language when supported, else English (MASTERPLAN 2.4).
 */
export function createAppService(deps: IAppServiceDeps): IAppService {
  return {
    getInfo: () => {
      const language =
        deps.savedLanguage() ?? resolveLanguage(deps.preferredLanguages());
      return {
        version: deps.version,
        env: deps.appEnv,
        platform: deps.platform,
        language,
        // Linux may report POSIX forms Intl rejects (en-US@posix).
        regionalLocale: toRegionalLocale(deps.regionalLocale(), language),
      };
    },
  };
}
