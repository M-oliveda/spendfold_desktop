import { describe, expect, it } from "vitest";

import {
  changeBasisPoints,
  divideHalfEven,
  formatBasisPoints,
  MAX_CHANGE_BASIS_POINTS,
  MAX_SHOWN_CHANGE_BASIS_POINTS,
  shareBasisPoints,
} from "./ratios.ts";

describe("divideHalfEven", () => {
  it.each([
    [7n, 2n, 4n],
    [5n, 2n, 2n],
    [6n, 4n, 2n],
    [10n, 4n, 2n],
    [-5n, 2n, -2n],
    [-7n, 2n, -4n],
    [-1n, 3n, 0n],
  ])("%s / %s is %s", (dividend, divisor, expected) => {
    expect(divideHalfEven(dividend, divisor)).toBe(expected);
  });

  it("refuses a divisor that is not positive", () => {
    expect(() => divideHalfEven(1n, 0n)).toThrow(RangeError);
  });
});

describe("shareBasisPoints", () => {
  it("is exact past 2^53 and 0 for an empty total", () => {
    expect(shareBasisPoints("1", "4")).toBe(2500);
    expect(shareBasisPoints("1", "3")).toBe(3333);
    expect(shareBasisPoints("3000000000000000", "4000000000000000")).toBe(7500);
    expect(shareBasisPoints(0, 0)).toBe(0);
  });
});

describe("changeBasisPoints", () => {
  it("compares with the previous total, within the limits", () => {
    expect(changeBasisPoints("150", "100")).toBe(5000);
    expect(changeBasisPoints("85", "100")).toBe(-1500);
    expect(changeBasisPoints("0", "100")).toBe(-10_000);
    expect(changeBasisPoints("100", "100")).toBe(0);
    expect(changeBasisPoints("100", "0")).toBeNull();
    expect(changeBasisPoints("1000000000000000000", "1")).toBe(
      MAX_CHANGE_BASIS_POINTS
    );
  });
});

describe("formatBasisPoints", () => {
  it("formats a percentage with one decimal", () => {
    expect(formatBasisPoints(1250, "en-US")).toBe("12.5%");
    // French puts a no-break space before %; ICU versions differ on which.
    expect(formatBasisPoints(10_000, "fr-FR")).toMatch(/^100,0\s%$/u);
  });

  it("formats with the decimals asked for", () => {
    expect(formatBasisPoints(MAX_SHOWN_CHANGE_BASIS_POINTS, "en-US", 0)).toBe(
      "999%"
    );
    expect(formatBasisPoints(MAX_CHANGE_BASIS_POINTS, "en-US")).toBe(
      "1,000,000,000.0%"
    );
  });
});
