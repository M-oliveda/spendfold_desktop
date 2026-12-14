import { describe, expect, it } from "vitest";

import {
  CROCKFORD_BASE32,
  decodeRecoveryKey,
  encodeRecoveryKey,
  formatRecoveryKey,
  normalizeRecoveryKey,
  normalizeRecoveryKeyGroup,
  RECOVERY_KEY_GROUP_COUNT,
  RECOVERY_KEY_LENGTH,
  recoveryKeyGroups,
  recoveryKeySchema,
} from "../recovery-key.ts";
import {
  changePasswordSchema,
  characterCount,
  newPasswordSchema,
  passwordInputSchema,
  passwordMatchesUsername,
  recoverSchema,
  sessionStateSchema,
  signInSchema,
  usernameSchema,
} from "./auth.ts";
import { adminAccountSchema, setupCompleteSchema } from "./setup.ts";
import {
  userCreateSchema,
  userSetActiveSchema,
  userUpdateSchema,
} from "./users.ts";

// The first 26 alphabet characters: a valid key, built rather than written
// out so secret scanners do not mistake test data for a key.
const KEY = CROCKFORD_BASE32.slice(0, RECOVERY_KEY_LENGTH);

function messages(result: {
  success: boolean;
  error?: { issues: { message: string }[] };
}): string[] {
  return result.error?.issues.map((issue) => issue.message) ?? [];
}

describe("recovery key", () => {
  it("round-trips 16 bytes through 26 characters", () => {
    const bytes = Uint8Array.from({ length: 16 }, (_, index) => index * 17);
    const text = encodeRecoveryKey(bytes);
    expect(text).toHaveLength(26);
    expect(decodeRecoveryKey(text)).toStrictEqual(bytes);
    expect(encodeRecoveryKey(new Uint8Array(16).fill(255))).toBe(
      `7${"Z".repeat(25)}`
    );
  });

  it("formats in groups of four", () => {
    expect(recoveryKeyGroups(KEY)).toHaveLength(RECOVERY_KEY_GROUP_COUNT);
    expect(formatRecoveryKey(KEY)).toBe("0123-4567-89AB-CDEF-GHJK-MNPQ-RS");
  });

  it("forgives case, dashes, spaces and look-alike letters", () => {
    expect(normalizeRecoveryKey("o123-4567 89ab-cdef-ghjk-mnpq-rs")).toBe(KEY);
    expect(normalizeRecoveryKeyGroup(" iL-o ")).toBe("110");
  });

  it.each([
    ["too short", "0123"],
    ["a U", `U${KEY.slice(1)}`],
    ["more than 128 bits", `8${KEY.slice(1)}`],
  ])("rejects %s", (_name, value) => {
    expect(normalizeRecoveryKey(value)).toBeUndefined();
  });

  it("throws on programming errors", () => {
    expect(() => encodeRecoveryKey(new Uint8Array(3))).toThrow();
    expect(() => decodeRecoveryKey("bad")).toThrow();
  });

  it("validates typed keys", () => {
    expect(recoveryKeySchema.parse(formatRecoveryKey(KEY))).toBe(KEY);
    expect(messages(recoveryKeySchema.safeParse("nope"))).toStrictEqual([
      "invalid_recovery_key",
    ]);
  });
});

describe("password policy (O5)", () => {
  it("counts characters, not UTF-16 units", () => {
    expect(characterCount("😀😀")).toBe(2);
  });

  it("needs 12 to 256 characters, any characters", () => {
    expect(newPasswordSchema.safeParse("x".repeat(11)).success).toBe(false);
    expect(messages(newPasswordSchema.safeParse("short"))).toStrictEqual([
      "passwordTooShort",
    ]);
    expect(newPasswordSchema.parse("😀".repeat(12))).toBe("😀".repeat(12));
    expect(
      messages(newPasswordSchema.safeParse("x".repeat(257)))
    ).toStrictEqual(["passwordTooLong"]);
    expect(newPasswordSchema.safeParse("x".repeat(2000)).success).toBe(false);
  });

  it("normalizes to NFC", () => {
    const decomposed = "café au lait!";
    expect(newPasswordSchema.parse(decomposed)).toBe("café au lait!");
    expect(passwordInputSchema.parse(decomposed)).toBe("café au lait!");
    expect(passwordInputSchema.safeParse("").success).toBe(false);
  });

  it("compares with the username without regard to case", () => {
    expect(passwordMatchesUsername("Ana", " ana ")).toBe(true);
    expect(passwordMatchesUsername("Ana1", "ana")).toBe(false);
  });
});

describe("account schemas", () => {
  it("lowercases and checks usernames", () => {
    expect(usernameSchema.parse("  Ana.P ")).toBe("ana.p");
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse(".ana").success).toBe(false);
    expect(
      signInSchema.parse({ username: " ANA ", password: "x" })
    ).toStrictEqual({ username: "ana", password: "x" });
  });

  it("refuses an unchanged password or the username as password", () => {
    expect(
      messages(
        changePasswordSchema.safeParse({
          currentPassword: "same password!",
          newPassword: "same password!",
        })
      )
    ).toStrictEqual(["passwordUnchanged"]);
    const admin = {
      username: "longusername",
      displayName: "Ana",
      password: "LongUserName",
    };
    expect(messages(adminAccountSchema.safeParse(admin))).toStrictEqual([
      "passwordIsUsername",
    ]);
    expect(
      messages(
        userCreateSchema.safeParse({
          username: "longusername",
          displayName: "X",
          role: "VIEWER",
          temporaryPassword: "longusername",
        })
      )
    ).toStrictEqual(["passwordIsUsername"]);
    expect(
      messages(
        recoverSchema.safeParse({
          recoveryKey: KEY,
          username: "longusername",
          newPassword: "LONGUSERNAME",
        })
      )
    ).toStrictEqual(["passwordIsUsername"]);
  });

  it("accepts the wizard's input", () => {
    expect(
      setupCompleteSchema.safeParse({
        currency: "EUR",
        admin: {
          username: "ana",
          displayName: "Ana",
          password: "a long passphrase",
        },
        confirmation: ["0123", "RS"],
      }).success
    ).toBe(true);
  });

  it("needs something to update and a password to reactivate", () => {
    expect(messages(userUpdateSchema.safeParse({ id: 1 }))).toStrictEqual([
      "nothingToUpdate",
    ]);
    expect(userSetActiveSchema.safeParse({ id: 1, active: true }).success).toBe(
      false
    );
    expect(
      userSetActiveSchema.safeParse({ id: 1, active: false }).success
    ).toBe(true);
  });

  it("shows the user only when unlocked", () => {
    expect(sessionStateSchema.safeParse({ status: "locked" }).success).toBe(
      true
    );
    expect(
      sessionStateSchema.safeParse({ status: "locked", user: {} }).success
    ).toBe(false);
  });
});
