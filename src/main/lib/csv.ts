/** One CSV cell: text, a number, or empty. */
export type CsvCell = string | number | null;

/** The byte order mark that makes Excel read UTF-8 (MASTERPLAN 4.8). */
export const CSV_BOM = "﻿";

/**
 * Characters that make a spreadsheet read a cell as a formula: `= + - @`
 * (MASTERPLAN 4.8), plus tab and carriage return (OWASP, "CSV Injection";
 * owner decision, Phase 6).
 */
const FORMULA_START = /^[=+\-@\t\r]/u;

/** Characters that need the cell quoted (RFC 4180, section 2). */
const NEEDS_QUOTES = /[",\r\n]/u;

/**
 * Formats one cell. Text that a spreadsheet would run as a formula gets a
 * leading `'`; numbers are written as they are, so negative counts stay
 * numbers. A cell with a comma, quote or line break is quoted, with quotes
 * doubled.
 */
export function csvCell(cell: CsvCell): string {
  if (cell === null) {
    return "";
  }
  if (typeof cell === "number") {
    return String(cell);
  }
  const text = FORMULA_START.test(cell) ? `'${cell}` : cell;
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * Builds a CSV document: RFC 4180 (https://www.rfc-editor.org/rfc/rfc4180),
 * CRLF line ends, UTF-8 with a byte order mark, header first.
 */
export function toCsv(
  header: readonly string[],
  rows: readonly (readonly CsvCell[])[]
): string {
  const lines = [header, ...rows].map((row) => row.map(csvCell).join(","));
  return `${CSV_BOM}${lines.join("\r\n")}\r\n`;
}
