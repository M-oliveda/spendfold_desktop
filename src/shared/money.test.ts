import { describe, expect, it } from "vitest";

import {
  averageMinor,
  formatAmount,
  formatMoney,
  formatMoneyCompact,
  fractionDigits,
  isCompactAmount,
  MAX_AMOUNT_MINOR,
  toDecimalString,
  toMinor,
} from "./money.ts";

describe("fractionDigits", () => {
  it.each([
    ["USD", 2],
    ["EUR", 2],
    ["JPY", 0],
    ["CLP", 0],
    ["BHD", 3],
  ])("%s has %i decimals", (currency, places) => {
    expect(fractionDigits(currency)).toBe(places);
  });

  it("refuses a currency without pinned decimals", () => {
    expect(() => fractionDigits("XYZ")).toThrow(RangeError);
  });
});

describe("toMinor", () => {
  it.each([
    ["1234.56", "USD", "en-US", 123_456],
    ["1,234.56", "USD", "en-US", 123_456],
    ["1,234,567.8", "USD", "en-US", 123_456_780],
    ["0.01", "USD", "en-US", 1],
    ["12", "USD", "en-US", 1200],
    ["  12.5 ", "USD", "en-US", 1250],
    ["1.234,56", "EUR", "es-ES", 123_456],
    ["1234,56", "EUR", "de-DE", 123_456],
    ["1 234,56", "EUR", "fr-FR", 123_456],
    ["1 234,56", "EUR", "fr-FR", 123_456],
    ["1 234,56", "EUR", "fr-FR", 123_456],
    ["1’234.56", "CHF", "de-CH", 123_456],
    ["1'234.56", "CHF", "de-CH", 123_456],
    ["12,34,567.50", "USD", "en-IN", 123_456_750],
    ["١٬٢٣٤٫٥٦", "USD", "ar-EG", 123_456],
    ["1234", "USD", "ar-EG", 123_400],
    ["1,234", "JPY", "en-US", 1234],
    ["0.125", "BHD", "en-US", 125],
    ["0", "USD", "en-US", 0],
    ["10000000000000", "USD", "en-US", MAX_AMOUNT_MINOR],
  ])("reads %j in %s (%s) as %i", (input, currency, locale, minor) => {
    expect(toMinor(input, currency, locale)).toBe(minor);
  });

  it.each([
    ["", "USD", "en-US"],
    ["   ", "USD", "en-US"],
    ["abc", "USD", "en-US"],
    ["-5", "USD", "en-US"],
    ["$5", "USD", "en-US"],
    ["5 USD", "USD", "en-US"],
    ["1e3", "USD", "en-US"],
    [".5", "USD", "en-US"],
    ["12.", "USD", "en-US"],
    ["1.2.3", "USD", "en-US"],
    ["1.234", "USD", "en-US"],
    ["12.5,0", "USD", "en-US"],
    ["1,5", "USD", "en-US"],
    [",123", "USD", "en-US"],
    ["1,", "USD", "en-US"],
    ["1234,567", "USD", "en-US"],
    ["1,2,345", "USD", "en-US"],
    ["1.5", "EUR", "de-DE"],
    ["12 34", "USD", "en-US"],
    ["1.5", "JPY", "en-US"],
    ["0.1234", "BHD", "en-US"],
    ["10000000000000.01", "USD", "en-US"],
    ["99999999999999999999999", "USD", "en-US"],
  ])("refuses %j in %s (%s)", (input, currency, locale) => {
    expect(toMinor(input, currency, locale)).toBeUndefined();
  });
});

describe("toDecimalString", () => {
  it.each([
    [123_456, "USD", "1234.56"],
    [5, "USD", "0.05"],
    [0, "USD", "0.00"],
    [1234, "JPY", "1234"],
    [125, "BHD", "0.125"],
    [12_345_678_901_234_567_890n, "USD", "123456789012345678.90"],
    ["900719925474099312", "USD", "9007199254740993.12"],
  ])("writes %s %s as %s", (minor, currency, text) => {
    expect(toDecimalString(minor, currency)).toBe(text);
  });

  it("refuses negative amounts", () => {
    expect(() => toDecimalString(-1, "USD")).toThrow(RangeError);
  });
});

describe("formatMoney", () => {
  it("uses the regional format and the currency's decimals", () => {
    expect(formatMoney(123_456, "USD", "en-US")).toBe("$1,234.56");
    expect(formatMoney(123_456, "EUR", "de-DE")).toBe("1.234,56 €");
    expect(formatMoney(1234, "JPY", "en-US")).toBe("¥1,234");
  });

  it("uses the pinned decimals even where the runtime's ICU differs", () => {
    // Electron 45's ICU gives RSD no decimals; the pinned table gives 2.
    expect(formatMoney(123_456, "RSD", "en-US")).toBe("RSD\u00A01,234.56");
    expect(formatAmount(123_456, "RSD", "en-US")).toBe("1,234.56");
  });

  it("is exact beyond 2^53 minor units", () => {
    expect(formatMoney("900719925474099312", "USD", "en-US")).toBe(
      "$9,007,199,254,740,993.12"
    );
  });
});

describe("isCompactAmount", () => {
  it("starts at one million major units of the currency", () => {
    expect(isCompactAmount(99_999_999, "USD")).toBe(false);
    expect(isCompactAmount("100000000", "USD")).toBe(true);
    expect(isCompactAmount(999_999, "JPY")).toBe(false);
    expect(isCompactAmount(1_000_000, "JPY")).toBe(true);
    expect(isCompactAmount(999_999_999, "BHD")).toBe(false);
    expect(isCompactAmount(1_000_000_000n, "BHD")).toBe(true);
  });
});

describe("formatMoneyCompact", () => {
  it("shortens in the regional format", () => {
    expect(formatMoneyCompact("1000000014171", "USD", "en-US")).toBe("$10B");
    expect(formatMoneyCompact(MAX_AMOUNT_MINOR, "USD", "en-US")).toBe("$10T");
    expect(formatMoneyCompact(125_000_000, "USD", "en-US")).toBe("$1.3M");
    expect(formatMoneyCompact(2_500_000, "JPY", "en-US")).toBe("¥2.5M");
    // Separators and words differ across ICU versions: check the parts.
    expect(formatMoneyCompact(125_000_000, "EUR", "es-ES")).toMatch(
      /^1,3\sM\s€$/u
    );
  });

  it("stays exact on the way in beyond 2^53 minor units", () => {
    expect(formatMoneyCompact("900719925474099312", "USD", "en-US")).toBe(
      "$9007T"
    );
  });
});

describe("formatAmount", () => {
  it("formats without the currency, and toMinor reads it back", () => {
    expect(formatAmount(123_450, "USD", "en-US")).toBe("1,234.50");
    expect(formatAmount(123_456, "EUR", "es-ES")).toBe("1234,56");
    expect(formatAmount(1_234_567, "EUR", "es-ES")).toBe("12.345,67");
    expect(formatAmount(1234, "JPY", "en-US")).toBe("1,234");
    for (const [minor, currency, locale] of [
      [123_456, "EUR", "fr-FR"],
      [MAX_AMOUNT_MINOR, "USD", "en-IN"],
      [1, "BHD", "ar-EG"],
    ] as const) {
      expect(
        toMinor(formatAmount(minor, currency, locale), currency, locale)
      ).toBe(minor);
    }
  });
});

describe("averageMinor", () => {
  it.each([
    [10, 2, 5n],
    [10, 3, 3n],
    [11, 3, 4n],
    [5, 2, 2n],
    [7, 2, 4n],
    [1, 2, 0n],
    [3, 2, 2n],
    ["30000000000000000000", 3, 10_000_000_000_000_000_000n],
  ])("averages %s over %i as %s (half to even)", (total, count, average) => {
    expect(averageMinor(total, count)).toBe(average);
  });

  it.each([[0], [-1], [1.5]])("refuses a count of %s", (count) => {
    expect(() => averageMinor(10, count)).toThrow(RangeError);
  });
});
