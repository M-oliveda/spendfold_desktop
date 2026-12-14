import { hashRaw } from "@node-rs/argon2";

/** Argon2id cost parameters, stored with every keyring entry. */
export interface IKdfParams {
  /** Memory, in KiB. */
  readonly memoryCost: number;
  /** Passes over the memory. */
  readonly timeCost: number;
  /** Lanes (threads). */
  readonly parallelism: number;
}

/**
 * The production cost (MASTERPLAN 4.5): m = 64 MiB, t = 3, p = 1. Tests pass
 * cheaper parameters; there is deliberately no setting or environment
 * variable that lowers this in the app.
 */
export const KDF_PARAMS: IKdfParams = Object.freeze({
  memoryCost: 64 * 1024,
  timeCost: 3,
  parallelism: 1,
});

/** Length of a key-encryption key (AES-256), in bytes. */
export const KEK_BYTES = 32;

/** Length of a salt, in bytes. */
export const SALT_BYTES = 16;

/**
 * Derives a 32-byte key-encryption key (KEK) from a password or the
 * recovery key with Argon2id, `@node-rs/argon2`'s default algorithm (ADR
 * 0002). `hashRaw` runs on libuv's thread pool, so the main process stays
 * responsive while it works. The caller wipes the returned buffer.
 */
export async function deriveKek(
  secret: string | Uint8Array,
  salt: Uint8Array,
  params: IKdfParams
): Promise<Buffer> {
  return hashRaw(secret, {
    salt,
    memoryCost: params.memoryCost,
    timeCost: params.timeCost,
    parallelism: params.parallelism,
    outputLen: KEK_BYTES,
  });
}
