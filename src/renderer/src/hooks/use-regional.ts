import { useAppInfo } from "@/app/use-app-info.ts";
import { DEFAULT_LANGUAGE } from "@shared/i18n/config.ts";

import type { Language } from "@shared/i18n/config.ts";

/** The formats a screen needs: the OS regional locale and the UI language. */
export interface IRegional {
  /** The OS regional format for dates, numbers and money (D13), BCP 47. */
  readonly locale: string;
  readonly language: Language;
}

/**
 * The OS regional locale and the UI language from `app:getInfo`, with the
 * defaults the app starts with until main answers.
 */
export function useRegional(): IRegional {
  const { data: info } = useAppInfo();
  return {
    locale: info?.regionalLocale ?? "en-US",
    language: info?.language ?? DEFAULT_LANGUAGE,
  };
}
