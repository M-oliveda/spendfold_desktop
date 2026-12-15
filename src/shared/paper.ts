// Paper size of printouts and PDFs (MASTERPLAN 4.8: A4 or Letter from the
// locale). `Intl` has no paper size, so the regions that use US Letter are
// pinned from CLDR's `paperSize` data (supplementalData.xml, "US-Letter"):
// https://github.com/unicode-org/cldr/blob/main/common/supplemental/supplementalData.xml

/** The paper sizes Spendfold prints on. */
export const PAPER_SIZES = ["A4", "Letter"] as const;

/** A paper size, as Electron's `pageSize` names it. */
export type PaperSize = (typeof PAPER_SIZES)[number];

/** The regions that use US Letter; every other region uses A4. */
const LETTER_REGIONS: ReadonlySet<string> = new Set([
  "BZ",
  "CA",
  "CL",
  "CO",
  "CR",
  "GT",
  "MX",
  "NI",
  "PA",
  "PH",
  "PR",
  "SV",
  "US",
  "VE",
]);

/**
 * The paper size of the OS regional format (D13): Letter for `en-US` or
 * `es-MX`, A4 for `fr-FR` or `pt-BR`. A locale without a region takes its
 * likely one (`en` is `en-US`); anything unreadable gives A4.
 */
export function paperSizeFor(regionalLocale: string): PaperSize {
  let region: string | undefined;
  try {
    region = new Intl.Locale(regionalLocale).maximize().region;
  } catch {
    return "A4";
  }
  // A locale without a likely region (none known) reads as "undefined".
  return LETTER_REGIONS.has(String(region)) ? "Letter" : "A4";
}
