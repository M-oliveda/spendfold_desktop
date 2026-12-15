import { describe, expect, it } from "vitest";

import { settingsUpdateSchema, settingsViewSchema } from "./settings.ts";

const VIEW = {
  currency: "JPY",
  currencyLocked: false,
  reportTitle: "Spendfold",
  autoLockMinutes: null,
  updateCheck: { enabled: true, activeInThisBuild: true },
  dataFolder: "/data",
};

describe("settingsViewSchema", () => {
  it("accepts the settings and refuses an unknown currency", () => {
    expect(settingsViewSchema.parse(VIEW)).toStrictEqual(VIEW);
    expect(
      settingsViewSchema.safeParse({ ...VIEW, currency: "XYZ" }).success
    ).toBe(false);
  });
});

describe("settingsUpdateSchema", () => {
  it("trims the title and keeps auto-lock off as null", () => {
    expect(
      settingsUpdateSchema.parse({
        reportTitle: "  Home ",
        autoLockMinutes: null,
      })
    ).toStrictEqual({ reportTitle: "Home", autoLockMinutes: null });
  });

  it.each([
    [{}, "Nothing to update"],
    [{ reportTitle: "   " }, "required"],
    [{ reportTitle: "x".repeat(101) }, "reportTitleTooLong"],
    [{ autoLockMinutes: 0 }, "autoLockRange"],
    [{ autoLockMinutes: 121 }, "autoLockRange"],
    [{ autoLockMinutes: 1.5 }, "autoLockRange"],
  ])("refuses %j (%s)", (patch, message) => {
    const result = settingsUpdateSchema.safeParse(patch);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it("refuses unknown fields", () => {
    expect(settingsUpdateSchema.safeParse({ theme: "dark" }).success).toBe(
      false
    );
  });
});
