import { describe, expect, it } from "vitest";

import {
  formatDateTime,
  isIsoDate,
  toRegionalLocale,
  isoDateSchema,
  toLocalIsoDate,
} from "./dates.ts";

describe("isIsoDate", () => {
  it.each([["2026-12-10"], ["2024-02-29"], ["2000-01-01"]])(
    "accepts %s",
    (value) => {
      expect(isIsoDate(value)).toBe(true);
    }
  );

  it.each([
    ["2026-02-30"],
    ["2025-02-29"],
    ["2026-13-01"],
    ["2026-00-10"],
    ["2026-1-1"],
    ["10/12/2026"],
    ["2026-12-10T00:00"],
    [""],
  ])("rejects %j", (value) => {
    expect(isIsoDate(value)).toBe(false);
  });
});

describe("isoDateSchema", () => {
  it("validates through isIsoDate", () => {
    expect(isoDateSchema.safeParse("2026-12-10").success).toBe(true);
    expect(isoDateSchema.safeParse("2026-12-32").success).toBe(false);
  });
});

describe("toLocalIsoDate", () => {
  it("uses the local calendar date, padded", () => {
    expect(toLocalIsoDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("formatDateTime", () => {
  it("follows the regional format, not the UI language", () => {
    const iso = new Date(2026, 11, 14, 9, 5).toISOString();
    expect(formatDateTime(iso, "en-US")).toBe(
      new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(2026, 11, 14, 9, 5))
    );
    expect(formatDateTime(iso, "de-DE")).toContain("14.12.2026");
  });
});

describe("toRegionalLocale", () => {
  it.each([
    ["pt-BR", "pt-BR"],
    ["en_US.UTF-8", "en-US"],
    ["en-US@posix", "en-US"],
    ["de_DE@euro", "de-DE"],
    ["C", "es"],
    ["POSIX", "es"],
    ["", "es"],
    ["not a locale!", "es"],
  ])("turns %j into %j", (raw, expected) => {
    expect(toRegionalLocale(raw, "es")).toBe(expected);
  });
});
