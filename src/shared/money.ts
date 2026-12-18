import { CURRENCY_DECIMALS } from "./currencies.ts";
import { divideHalfEven } from "./ratios.ts";

// Money (MASTERPLAN 4.7, D12, ADR 0004): amounts are integers in the
// app-wide currency's minor unit (cents for USD, yen for JPY). They are
// parsed and formatted through strings and BigInt, never through floating
// point, and displayed with `Intl` in the OS regional format.

/** Largest amount in minor units (MASTERPLAN 4.3: 10^15). */
export const MAX_AMOUNT_MINOR = 1_000_000_000_000_000;

/** A whole amount in minor units: a safe integer, a BigInt, or its digits. */
export type MinorAmount = number | bigint | string;

/**
 * The number of decimals of `currency`'s minor unit (2 for USD, 0 for JPY,
 * 3 for BHD), from the pinned table (`CURRENCY_DECIMALS`, ADR 0004), never
 * from the runtime's ICU, so an upgrade cannot change what stored amounts
 * mean.
 *
 * @throws RangeError for a currency without pinned decimals; currencies are
 *   validated by `currencySchema` before they reach here.
 */
export function fractionDigits(currency: string): number {
  const digits = CURRENCY_DECIMALS[currency];
  if (digits === undefined) {
    throw new RangeError(`No pinned decimals for ${currency}`);
  }
  return digits;
}

/**
 * Group separators that look alike, so either one may be typed: any space
 * (fr-FR uses U+202F) and either apostrophe (de-CH writes `'` or `’`,
 * depending on the ICU version).
 */
const LOOK_ALIKES: readonly (readonly [RegExp, string])[] = [
  [/^[\s\u00A0\u202F]$/u, " "],
  [/^['\u2019]$/u, "'"],
];

/** A separator's look-alike class: itself, or the class it belongs to. */
function separatorClass(char: string): string {
  return LOOK_ALIKES.find(([pattern]) => pattern.test(char))?.[1] ?? char;
}

/** How a locale writes numbers: its separators and its digits. */
interface INumberSymbols {
  readonly decimal: ReadonlySet<string>;
  /** Separator classes ({@link separatorClass}) of the group separator. */
  readonly group: ReadonlySet<string>;
  /** Maps each digit the locale writes (and ASCII digits) to `0`–`9`. */
  readonly digits: ReadonlyMap<string, string>;
}

function numberSymbols(locale: string): INumberSymbols {
  const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5);
  const symbols = (type: Intl.NumberFormatPartTypes): Set<string> =>
    new Set(
      parts
        .filter((part) => part.type === type)
        .map((part) => separatorClass(part.value))
    );
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const digits = new Map<string, string>();
  for (let digit = 0; digit <= 9; digit += 1) {
    digits.set(String(digit), String(digit));
    digits.set(plain.format(digit), String(digit));
  }
  return {
    decimal: symbols("decimal"),
    group: symbols("group"),
    digits,
  };
}

/**
 * Checks digit grouping: the first group has 1 to 3 digits, the last
 * exactly 3, and those between 2 or 3 (Indian grouping, `12,34,567`). So
 * `1.5` typed in a locale whose group separator is `.` is refused instead
 * of being read as 15.
 */
function validGrouping(groups: readonly string[]): boolean {
  return groups.every((group, index) => {
    if (index === 0) {
      return group.length >= 1 && group.length <= 3;
    }
    if (index === groups.length - 1) {
      return group.length === 3;
    }
    return group.length === 2 || group.length === 3;
  });
}

/** The digits of an amount as typed: whole-part groups and decimals. */
interface ITypedNumber {
  readonly groups: readonly string[];
  /** `undefined` when no decimal separator was typed. */
  readonly decimals: string | undefined;
}

/** Splits `text` into groups and decimals; `undefined` on any other char. */
function splitNumber(
  text: string,
  symbols: INumberSymbols
): ITypedNumber | undefined {
  const groups: string[] = [];
  let current = "";
  let decimals: string | undefined;
  for (const char of text) {
    const digit = symbols.digits.get(char);
    if (digit !== undefined) {
      if (decimals === undefined) {
        current += digit;
      } else {
        decimals += digit;
      }
    } else if (
      symbols.decimal.has(separatorClass(char)) &&
      decimals === undefined
    ) {
      decimals = "";
    } else if (
      decimals === undefined &&
      symbols.group.has(separatorClass(char))
    ) {
      groups.push(current);
      current = "";
    } else {
      return undefined;
    }
  }
  groups.push(current);
  return { groups, decimals };
}

/**
 * Parses an amount typed in `locale`'s format (`1.234,56` in `es-ES`,
 * `1,234.56` in `en-US`) into minor units of `currency`. Group separators
 * are optional but must sit in valid places; look-alike separators are
 * accepted (any space, either apostrophe). The locale's own digits are accepted as well as ASCII
 * ones. More decimals than the currency has are refused, never rounded.
 *
 * @returns The amount in minor units, from 0 to {@link MAX_AMOUNT_MINOR},
 *   or `undefined` when the text is not such an amount (negative amounts
 *   and currency symbols included).
 */
export function toMinor(
  input: string,
  currency: string,
  locale: string
): number | undefined {
  const typed = splitNumber(
    input.normalize("NFC").trim(),
    numberSymbols(locale)
  );
  if (typed === undefined) {
    return undefined;
  }
  const { groups, decimals } = typed;
  const places = fractionDigits(currency);
  if (
    groups[0] === "" ||
    (groups.length > 1 && !validGrouping(groups)) ||
    decimals === "" ||
    (decimals ?? "").length > places
  ) {
    return undefined;
  }
  const minor = BigInt(
    `${groups.join("")}${(decimals ?? "").padEnd(places, "0")}`
  );
  return minor <= BigInt(MAX_AMOUNT_MINOR) ? Number(minor) : undefined;
}

/**
 * An amount in minor units as a plain decimal string in major units, such
 * as `1234.56` for 123456 cents or `1234` for 1234 yen: for CSV files and
 * for `Intl`, which formats decimal strings exactly.
 *
 * @throws RangeError for a negative amount; amounts are always positive.
 */
export function toDecimalString(minor: MinorAmount, currency: string): string {
  const value = BigInt(minor);
  if (value < 0n) {
    throw new RangeError("Amounts are never negative");
  }
  const digits = value.toString();
  const places = fractionDigits(currency);
  if (places === 0) {
    return digits;
  }
  const padded = digits.padStart(places + 1, "0");
  return `${padded.slice(0, -places)}.${padded.slice(-places)}`;
}

/**
 * Formats an amount with its currency in the OS regional format (D13), such
 * as `$1,234.56` or `1.234,56 €`. Exact for any size: the amount reaches
 * `Intl` as a decimal string, never as a float.
 */
export function formatMoney(
  minor: MinorAmount,
  currency: string,
  locale: string
): string {
  const places = fractionDigits(currency);
  // The pinned decimals, not ICU's own, so display matches storage.
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: places,
    maximumFractionDigits: places,
  }).format(toDecimalString(minor, currency) as Intl.StringNumericLiteral);
}

/**
 * Amounts from this many major units up are shortened on screen
 * ({@link formatMoneyCompact}): `$999,999.99` stays exact, `$1.2M` does not.
 */
export const COMPACT_FROM_MAJOR = 1_000_000;

/**
 * Whether an amount is large enough to be shortened on screen: at least
 * {@link COMPACT_FROM_MAJOR} major units of `currency`.
 */
export function isCompactAmount(minor: MinorAmount, currency: string): boolean {
  const threshold =
    BigInt(COMPACT_FROM_MAJOR) * 10n ** BigInt(fractionDigits(currency));
  return BigInt(minor) >= threshold;
}

/**
 * Formats an amount in short form with its currency in the OS regional
 * format, such as `$10B`, `10 Md $US` or `US$ 1,2 mi`, for numbers too long
 * to fit their place on screen. It is rounded, so every place that shows it
 * also gives the exact amount ({@link formatMoney}); CSV, print and PDF
 * always use the exact one.
 */
export function formatMoneyCompact(
  minor: MinorAmount,
  currency: string,
  locale: string
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    notation: "compact",
  }).format(toDecimalString(minor, currency) as Intl.StringNumericLiteral);
}

/**
 * Formats an amount without its currency, with the currency's decimals and
 * the locale's grouping (`1.234,56`): what a money field shows, and what
 * {@link toMinor} reads back.
 */
export function formatAmount(
  minor: MinorAmount,
  currency: string,
  locale: string
): string {
  const places = fractionDigits(currency);
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: places,
    maximumFractionDigits: places,
  }).format(toDecimalString(minor, currency) as Intl.StringNumericLiteral);
}

/**
 * The average of `count` amounts adding up to `total`, rounded half to
 * even to whole minor units (MASTERPLAN 4.7: averages round at display).
 *
 * @throws RangeError when `count` is not a positive integer.
 */
export function averageMinor(total: MinorAmount, count: number): bigint {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError("count must be a positive integer");
  }
  return divideHalfEven(BigInt(total), BigInt(count));
}
