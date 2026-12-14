import { useMemo } from "react";

import { useAppInfo } from "@/app/use-app-info.ts";

/**
 * Formats whole numbers (counts, page numbers) with the OS regional locale,
 * like dates (MASTERPLAN 4.7): never by hand.
 */
export function useNumberFormat(): (value: number) => string {
  const { data: info } = useAppInfo();
  const locale = info?.regionalLocale ?? "en-US";
  return useMemo(() => {
    const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    return (value: number) => format.format(value);
  }, [locale]);
}
