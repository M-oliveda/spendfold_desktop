import { describe, expect, it } from "vitest";

import { ERROR_CODES, isErrorCode } from "./errors.ts";

describe("ERROR_CODES", () => {
  it("uses the SPF-nxxx format", () => {
    for (const code of Object.values(ERROR_CODES)) {
      expect(code).toMatch(/^SPF-[1-59]\d{3}$/u);
    }
  });

  it("never reuses a code", () => {
    const codes = Object.values(ERROR_CODES);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe("isErrorCode", () => {
  it.each([["SPF-3001"], ["SPF-9001"]])("accepts %s", (code) => {
    expect(isErrorCode(code)).toBe(true);
  });

  it.each([["SPF-0000"], ["SESSION_LOCKED"], [3001], [null], [undefined]])(
    "rejects %s",
    (value) => {
      expect(isErrorCode(value)).toBe(false);
    }
  );
});
