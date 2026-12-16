import { describe, expect, it } from "vitest";

import { currentPlatform } from "./platform.ts";

describe("currentPlatform", () => {
  it("names the three targets and refuses others", () => {
    expect(currentPlatform("darwin")).toBe("darwin");
    expect(currentPlatform("win32")).toBe("win32");
    expect(currentPlatform()).toBe(process.platform);
    expect(() => currentPlatform("aix")).toThrow("Unsupported platform: aix");
  });
});
