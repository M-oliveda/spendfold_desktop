import { enUS } from "react-day-picker/locale/en-US";
import { es } from "react-day-picker/locale/es";
import { fr } from "react-day-picker/locale/fr";
import { ptBR } from "react-day-picker/locale/pt-BR";

import type { Language } from "@shared/i18n/config.ts";
import type { ComponentProps } from "react";
import type { DayPicker } from "react-day-picker";

/** A React DayPicker locale: its translated button and grid labels. */
export type DayPickerLocale = NonNullable<
  ComponentProps<typeof DayPicker>["locale"]
>;

/**
 * The calendar's labels in each UI language (screen-reader names of the
 * navigation buttons and days). Month and day names are formatted by
 * `Intl` instead (`Calendar`). Imported one by one, so the bundle holds
 * only the app's four languages (D4).
 */
export const DAY_PICKER_LOCALES: Readonly<Record<Language, DayPickerLocale>> = {
  en: enUS,
  es,
  fr,
  pt: ptBR,
};
