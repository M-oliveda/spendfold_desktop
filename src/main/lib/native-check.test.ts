import { describe, expect, it } from "vitest";

import { checkNativeModules } from "./native-check.ts";

describe("checkNativeModules", () => {
  it("loads SQLite3 Multiple Ciphers and runs Argon2id", () => {
    const report = checkNativeModules();
    expect(report.sqliteCipher).toMatch(/^SQLite3 Multiple Ciphers \d+\.\d+/);
    expect(report.sqlite).toMatch(/^3\.\d+\.\d+$/);
    expect(report.argon2id).toBe(true);
  });
});
