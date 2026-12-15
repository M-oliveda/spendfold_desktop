import { describe, expect, it } from "vitest";

import { appSettingsFormSchema } from "./zod.ts";

const VALUES = {
  currency: "USD",
  reportTitle: "Home",
  autoLockEnabled: true,
  autoLockMinutes: "15",
  updateCheck: true,
};

describe("appSettingsFormSchema", () => {
  it.each(["0", "121", "1.5", "abc", ""])("refuses %j minutes", (minutes) => {
    expect(
      appSettingsFormSchema.safeParse({ ...VALUES, autoLockMinutes: minutes })
        .error?.issues[0]?.message
    ).toBe("autoLockRange");
  });

  it("reads the minutes, or none when auto-lock is off", () => {
    expect(
      appSettingsFormSchema.parse({ ...VALUES, autoLockMinutes: " 120 " })
    ).toMatchObject({ autoLockMinutes: 120 });
    expect(
      appSettingsFormSchema.parse({
        ...VALUES,
        autoLockEnabled: false,
        autoLockMinutes: "abc",
      })
    ).toMatchObject({ autoLockMinutes: null });
  });
});
