import { describe, expect, it } from "vitest";

import { hasRole, roleSchema } from "./roles.ts";

describe("hasRole", () => {
  it.each([
    ["ADMIN", "ADMIN", true],
    ["ADMIN", "EDITOR", true],
    ["ADMIN", "VIEWER", true],
    ["EDITOR", "ADMIN", false],
    ["EDITOR", "EDITOR", true],
    ["EDITOR", "VIEWER", true],
    ["VIEWER", "ADMIN", false],
    ["VIEWER", "EDITOR", false],
    ["VIEWER", "VIEWER", true],
  ] as const)("%s meets %s: %s", (actual, required, expected) => {
    expect(hasRole(actual, required)).toBe(expected);
  });
});

describe("roleSchema", () => {
  it("accepts the three roles only, in upper case", () => {
    expect(roleSchema.safeParse("EDITOR").success).toBe(true);
    expect(roleSchema.safeParse("editor").success).toBe(false);
    expect(roleSchema.safeParse("OWNER").success).toBe(false);
  });
});
