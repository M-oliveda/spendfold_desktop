import { z } from "./zod.ts";

/**
 * The recovery key's text form (MASTERPLAN 4.5): 128 random bits as
 * Crockford Base32, 26 characters shown in groups of four,
 * `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XX`. Crockford's alphabet has no I, L, O or
 * U, and input is forgiving: case is ignored, O reads as 0, I and L read as
 * 1, and spaces and dashes are skipped. Pure code: main generates the bytes,
 * the renderer only formats what the user types.
 */
export const CROCKFORD_BASE32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** The key's size in bytes (128 bits). */
export const RECOVERY_KEY_BYTES = 16;

/** Characters in the key: ⌈128 / 5⌉. */
export const RECOVERY_KEY_LENGTH = 26;

/** Characters per displayed group. */
export const RECOVERY_KEY_GROUP_SIZE = 4;

/** Number of displayed groups (the last one has two characters). */
export const RECOVERY_KEY_GROUP_COUNT = Math.ceil(
  RECOVERY_KEY_LENGTH / RECOVERY_KEY_GROUP_SIZE
);

const BITS_PER_CHAR = 5;

/** Only alphabet characters (the length is checked separately). */
const CANONICAL = new RegExp(`^[${CROCKFORD_BASE32}]*$`, "u");

/** The 130 bits of 26 characters hold 128; the first two are always 0. */
const PADDING_BITS =
  RECOVERY_KEY_LENGTH * BITS_PER_CHAR - RECOVERY_KEY_BYTES * 8;

/**
 * Encodes 16 bytes as 26 Crockford Base32 characters, most significant bit
 * first, with two zero bits in front.
 *
 * @throws Error when `bytes` is not 16 bytes long (a programming error).
 */
export function encodeRecoveryKey(bytes: Uint8Array): string {
  if (bytes.length !== RECOVERY_KEY_BYTES) {
    throw new Error(`A recovery key has ${String(RECOVERY_KEY_BYTES)} bytes.`);
  }
  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  let text = "";
  for (let index = RECOVERY_KEY_LENGTH - 1; index >= 0; index -= 1) {
    const digit = Number((value >> BigInt(index * BITS_PER_CHAR)) & 31n);
    text += CROCKFORD_BASE32.charAt(digit);
  }
  return text;
}

/**
 * Normalizes typed text to the key's 26 canonical characters, or returns
 * `undefined` when it cannot be a recovery key (wrong length, a character
 * outside the alphabet, or a value above 128 bits).
 */
export function normalizeRecoveryKey(input: string): string | undefined {
  const compact = normalizeRecoveryKeyGroup(input);
  if (compact.length !== RECOVERY_KEY_LENGTH || !CANONICAL.test(compact)) {
    return undefined;
  }
  // The first character carries the two padding bits, which must be 0.
  const first = CROCKFORD_BASE32.indexOf(compact.charAt(0));
  if (first >> (BITS_PER_CHAR - PADDING_BITS) !== 0) {
    return undefined;
  }
  return compact;
}

/**
 * Decodes 26 canonical characters (see {@link normalizeRecoveryKey}) back to
 * the key's 16 bytes.
 *
 * @throws Error when `text` is not a normalized key (a programming error).
 */
export function decodeRecoveryKey(text: string): Uint8Array {
  if (normalizeRecoveryKey(text) !== text) {
    throw new Error("Not a normalized recovery key.");
  }
  let value = 0n;
  for (const char of text) {
    value = (value << 5n) | BigInt(CROCKFORD_BASE32.indexOf(char));
  }
  const bytes = new Uint8Array(RECOVERY_KEY_BYTES);
  for (let index = RECOVERY_KEY_BYTES - 1; index >= 0; index -= 1) {
    bytes[index] = Number(value & 255n);
    value >>= 8n;
  }
  return bytes;
}

/** Splits a normalized key into its display groups. */
export function recoveryKeyGroups(text: string): readonly string[] {
  const groups: string[] = [];
  for (let start = 0; start < text.length; start += RECOVERY_KEY_GROUP_SIZE) {
    groups.push(text.slice(start, start + RECOVERY_KEY_GROUP_SIZE));
  }
  return groups;
}

/** Formats a normalized key for display: `XXXX-XXXX-…-XX`. */
export function formatRecoveryKey(text: string): string {
  return recoveryKeyGroups(text).join("-");
}

/**
 * Normalizes one typed group the same forgiving way as a whole key, for the
 * setup wizard's confirmation step.
 */
export function normalizeRecoveryKeyGroup(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s-]/gu, "")
    .replace(/O/gu, "0")
    .replace(/[IL]/gu, "1");
}

/** Validates a typed recovery key and outputs its canonical 26 characters. */
export const recoveryKeySchema = z
  .string()
  .max(64)
  .transform((value, context) => {
    const normalized = normalizeRecoveryKey(value);
    if (normalized === undefined) {
      context.addIssue({ code: "custom", message: "invalid_recovery_key" });
      return z.NEVER;
    }
    return normalized;
  });
