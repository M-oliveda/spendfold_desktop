import { describe, expect, it } from "vitest";

import {
  COMMON_CURRENCIES,
  CURRENCIES,
  CURRENCY_DECIMALS,
  currencySchema,
  orderCurrencies,
} from "./currencies.ts";

describe("orderCurrencies", () => {
  it("puts the common currencies first, in their fixed order", () => {
    expect(orderCurrencies(["ZAR", "EUR", "AED", "USD"])).toStrictEqual([
      "USD",
      "EUR",
      "AED",
      "ZAR",
    ]);
  });

  it("leaves out common currencies the runtime does not support", () => {
    expect(orderCurrencies(["SEK"])).toStrictEqual(["SEK"]);
  });

  it("lists each code once and returns a frozen list", () => {
    const ordered = orderCurrencies(["USD", "USD", "NOK"]);
    expect(ordered).toStrictEqual(["USD", "NOK"]);
    expect(Object.isFrozen(ordered)).toBe(true);
  });
});

describe("CURRENCIES", () => {
  it("starts with every common currency (Node ships full ICU)", () => {
    expect(CURRENCIES.slice(0, COMMON_CURRENCIES.length)).toStrictEqual([
      ...COMMON_CURRENCIES,
    ]);
  });
});

describe("CURRENCY_DECIMALS", () => {
  // A currency added to or removed from the runtime fails here, so its
  // decimals are always chosen on purpose (owner decision, Phase 7).
  it("pins the decimals of exactly the currencies the runtime knows", () => {
    expect(Object.keys(CURRENCY_DECIMALS).sort()).toStrictEqual(
      [...Intl.supportedValuesOf("currency")].sort()
    );
  });

  it("pins whole numbers of decimals and cannot be changed", () => {
    expect(
      Object.values(CURRENCY_DECIMALS).every(
        (digits) => Number.isInteger(digits) && digits >= 0 && digits <= 4
      )
    ).toBe(true);
    expect(Object.isFrozen(CURRENCY_DECIMALS)).toBe(true);
  });
});

describe("currencySchema", () => {
  it.each([["USD"], ["JPY"], ["CLP"]])("accepts %s", (code) => {
    expect(currencySchema.safeParse(code).success).toBe(true);
  });

  it.each([["usd"], ["XYZ1"], [""], [840]])("rejects %s", (value) => {
    expect(currencySchema.safeParse(value).success).toBe(false);
  });
});
