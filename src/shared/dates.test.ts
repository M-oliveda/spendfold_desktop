import { describe, expect, it } from "vitest";

import {
  addMonths,
  appDateSchema,
  formatDateTime,
  formatIsoDate,
  formatMonth,
  fromIsoDate,
  isIsoDate,
  isoDateSchema,
  MAX_DATE,
  MIN_DATE,
  monthEnd,
  monthKeys,
  periodRange,
  toLocalIsoDate,
  toRegionalLocale,
  weekStart,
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

describe("appDateSchema", () => {
  it("accepts real dates from 1900 to 2999, future ones included", () => {
    expect(appDateSchema.parse(MIN_DATE)).toBe(MIN_DATE);
    expect(appDateSchema.parse(MAX_DATE)).toBe(MAX_DATE);
    expect(appDateSchema.parse("2027-06-01")).toBe("2027-06-01");
  });

  it.each([["1899-12-31"], ["3000-01-01"]])("refuses %s", (value) => {
    const result = appDateSchema.safeParse(value);
    expect(result.error?.issues.map((issue) => issue.message)).toStrictEqual([
      "dateOutOfRange",
    ]);
  });

  it("refuses dates that do not exist", () => {
    expect(appDateSchema.safeParse("2026-02-30").success).toBe(false);
  });
});

describe("formatIsoDate", () => {
  it("formats the calendar date in the regional format, in any time zone", () => {
    expect(formatIsoDate("2026-12-14", "en-US")).toBe("Dec 14, 2026");
    expect(formatIsoDate("2026-12-14", "de-DE")).toBe("14.12.2026");
    expect(formatIsoDate("2026-01-01", "en-US", "short")).toBe("1/1/26");
  });
});

describe("weekStart", () => {
  it.each([
    ["en-US", 0],
    ["de-DE", 1],
    ["pt-BR", 0],
    ["ar-EG", 6],
  ])("starts weeks in %s on day %i", (locale, day) => {
    expect(weekStart(locale)).toBe(day);
  });
});

describe("periodRange", () => {
  it.each([
    ["thisMonth", "2026-12-14", "2026-12-01", "2026-12-31"],
    ["thisMonth", "2024-02-10", "2024-02-01", "2024-02-29"],
    ["lastMonth", "2026-12-14", "2026-11-01", "2026-11-30"],
    ["lastMonth", "2026-01-31", "2025-12-01", "2025-12-31"],
    ["lastMonth", "2026-03-31", "2026-02-01", "2026-02-28"],
    ["thisYear", "2026-12-14", "2026-01-01", "2026-12-31"],
    ["last12Months", "2026-12-14", "2026-01-01", "2026-12-31"],
    ["last12Months", "2026-03-05", "2025-04-01", "2026-03-31"],
  ] as const)("%s seen from %s is %s to %s", (preset, today, from, to) => {
    expect(periodRange(preset, today)).toStrictEqual({ from, to });
  });
});

describe("fromIsoDate", () => {
  it("is the local midnight of the date, and toLocalIsoDate reverses it", () => {
    const date = fromIsoDate("2026-02-28");
    expect(date).toStrictEqual(new Date(2026, 1, 28));
    expect(toLocalIsoDate(date)).toBe("2026-02-28");
  });
});

describe("month helpers", () => {
  it("moves by whole months from any day", () => {
    expect(addMonths("2026-12-15", 0)).toBe("2026-12-01");
    expect(addMonths("2026-01-31", -1)).toBe("2025-12-01");
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-01");
  });

  it("finds the last day of a month, leap years included", () => {
    expect(monthEnd("2024-02-10")).toBe("2024-02-29");
    expect(monthEnd("2026-02-10")).toBe("2026-02-28");
    expect(monthEnd("2026-12-01")).toBe("2026-12-31");
  });

  it("lists every month a range touches", () => {
    expect(monthKeys("2026-11-30", "2027-01-01")).toStrictEqual([
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
    expect(monthKeys("2026-12-31", "2026-12-01")).toStrictEqual(["2026-12"]);
    expect(monthKeys("2027-01-01", "2026-12-31")).toStrictEqual([]);
  });

  it("formats a month in the regional format", () => {
    expect(formatMonth("2026-12", "en-US")).toBe("Dec 2026");
    expect(formatMonth("2026-01", "es-ES", "long")).toBe("enero de 2026");
  });
});
