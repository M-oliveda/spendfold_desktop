import { randomBytes } from "node:crypto";
import {
  closeSync,
  fsyncSync,
  openSync,
  readFileSync,
  renameSync,
  writeSync,
} from "node:fs";

import { z } from "../../shared/zod.ts";
import { AppError } from "../lib/app-error.ts";
import { wipe } from "./data-key.ts";
import { deriveKek, KDF_PARAMS, SALT_BYTES } from "./kdf.ts";
import { unwrapKey, wrapKey } from "./wrap.ts";

import type { IKdfParams } from "./kdf.ts";

// keyring.json (MASTERPLAN 4.4, 4.5, ADR 0002): the data key wrapped once
// per active account and once with the recovery key. Nothing in it is a
// secret on its own; usernames are in clear so sign-in can find the entry.

const base64 = z.base64().min(1);

const kdfSchema = z.strictObject({
  memoryCost: z.int().positive(),
  timeCost: z.int().positive(),
  parallelism: z.int().positive(),
});

const wrappedSchema = z.strictObject({
  salt: base64,
  kdf: kdfSchema,
  iv: base64,
  wrappedDek: base64,
  tag: base64,
});

const userEntrySchema = wrappedSchema.extend({
  userId: z.int().positive(),
  username: z.string().min(1),
});

/** The file's format, version 1. */
export const keyringSchema = z.strictObject({
  version: z.literal(1),
  users: z.array(userEntrySchema),
  recovery: wrappedSchema,
});

/** A wrapped copy of the data key with what is needed to unwrap it. */
export type WrappedEntry = z.infer<typeof wrappedSchema>;

/** An account's entry. */
export type UserKeyEntry = z.infer<typeof userEntrySchema>;

/** The whole keyring. */
export type Keyring = z.infer<typeof keyringSchema>;

/** The associated data of an account's entry: binds it to the user id. */
export function userAad(userId: number): string {
  return `spendfold-keyring:v1:user:${String(userId)}`;
}

/** The associated data of the recovery entry. */
export const RECOVERY_AAD = "spendfold-keyring:v1:recovery";

/**
 * Reads `keyring.json`. `undefined` when it does not exist.
 *
 * @throws AppError `KEYRING_CORRUPT` when it cannot be parsed or does not
 *   match the format; the file is never rewritten in that case.
 */
export function readKeyring(file: string): Keyring | undefined {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if (Reflect.get(Object(error), "code") === "ENOENT") {
      return undefined;
    }
    throw new AppError("KEYRING_CORRUPT", { cause: error });
  }
  try {
    return keyringSchema.parse(JSON.parse(text));
  } catch (error) {
    throw new AppError("KEYRING_CORRUPT", { cause: error });
  }
}

/** Writes `text` to `path` and flushes it to disk before returning. */
function writeDurably(path: string, text: string): void {
  const fd = openSync(path, "w", 0o600);
  try {
    writeSync(fd, text);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

/**
 * Saves the keyring atomically: a flushed temporary file renamed over the
 * old one, so a crash leaves either the old or the new keyring, never half
 * of one. `target` may differ from the final name (setup writes
 * `keyring.json.partial` first).
 */
export function writeKeyring(target: string, keyring: Keyring): void {
  const checked = keyringSchema.parse(keyring);
  const temporary = `${target}.tmp`;
  writeDurably(temporary, `${JSON.stringify(checked, null, 2)}\n`);
  renameSync(temporary, target);
}

/**
 * A key-encryption key derived for a new entry, with its salt and cost.
 * Deriving is slow and async; wrapping with it ({@link sealWith}) is fast
 * and sync, so a caller can derive first and then wrap inside a database
 * transaction, once the account's id is known.
 */
export interface ISealKey {
  readonly salt: Buffer;
  readonly kdf: IKdfParams;
  readonly kek: Buffer;
}

/** Derives a key for a new entry from `secret` with a fresh salt. */
export async function deriveSealKey(
  secret: string | Uint8Array,
  params: IKdfParams = KDF_PARAMS
): Promise<ISealKey> {
  const salt = randomBytes(SALT_BYTES);
  return {
    salt,
    kdf: { ...params },
    kek: await deriveKek(secret, salt, params),
  };
}

/** Wraps `dek` with a derived key and wipes the key. Use it once. */
export function sealWith(
  sealKey: ISealKey,
  dek: Buffer,
  aad: string
): WrappedEntry {
  try {
    return {
      salt: sealKey.salt.toString("base64"),
      kdf: sealKey.kdf,
      ...wrapKey(dek, sealKey.kek, aad),
    };
  } finally {
    wipe(sealKey.kek);
  }
}

/**
 * Wraps `dek` under a key derived from `secret` (a password or the recovery
 * key's bytes) with a fresh salt.
 */
export async function sealEntry(
  dek: Buffer,
  secret: string | Uint8Array,
  aad: string,
  params: IKdfParams = KDF_PARAMS
): Promise<WrappedEntry> {
  return sealWith(await deriveSealKey(secret, params), dek, aad);
}

/**
 * Unwraps the data key from an entry with `secret`. `undefined` when the
 * secret is wrong or the entry was tampered with.
 */
export async function openEntry(
  entry: WrappedEntry,
  secret: string | Uint8Array,
  aad: string
): Promise<Buffer | undefined> {
  const kek = await deriveKek(
    secret,
    Buffer.from(entry.salt, "base64"),
    entry.kdf
  );
  try {
    return unwrapKey(entry, kek, aad);
  } finally {
    wipe(kek);
  }
}

/**
 * Spends the same Argon2id work as {@link openEntry} without an entry, so
 * an unknown username takes as long to refuse as a wrong password.
 */
export async function spendDecoyWork(
  secret: string | Uint8Array,
  params: IKdfParams = KDF_PARAMS
): Promise<void> {
  wipe(await deriveKek(secret, randomBytes(SALT_BYTES), params));
}

/** Finds an account's entry by username (stored lowercase). */
export function findUserEntry(
  keyring: Keyring,
  username: string
): UserKeyEntry | undefined {
  return keyring.users.find((entry) => entry.username === username);
}

/** The keyring with `entry` added, replacing any entry for the same user. */
export function withUserEntry(keyring: Keyring, entry: UserKeyEntry): Keyring {
  return {
    ...keyring,
    users: [
      ...keyring.users.filter((current) => current.userId !== entry.userId),
      entry,
    ],
  };
}

/** The keyring without the account's entry. */
export function withoutUser(keyring: Keyring, userId: number): Keyring {
  return {
    ...keyring,
    users: keyring.users.filter((entry) => entry.userId !== userId),
  };
}
