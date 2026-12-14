import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import { takeKey, wipe } from "./data-key.ts";

/** AES-256-GCM output, base64 encoded for `keyring.json`. */
export interface IWrappedKey {
  readonly iv: string;
  readonly wrappedDek: string;
  readonly tag: string;
}

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * Wraps the data key with a key-encryption key (MASTERPLAN 4.5). `aad` binds
 * the result to one keyring entry, so entries cannot be swapped between
 * accounts in the file.
 */
export function wrapKey(dek: Buffer, kek: Buffer, aad: string): IWrappedKey {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, kek, iv, {
    authTagLength: TAG_BYTES,
  });
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const wrapped = Buffer.concat([cipher.update(dek), cipher.final()]);
  return {
    iv: iv.toString("base64"),
    wrappedDek: wrapped.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
}

/**
 * Unwraps the data key. Returns `undefined` when the GCM tag does not verify:
 * a wrong password or recovery key, or an entry that was edited or moved.
 * There is no separate password hash to attack (MASTERPLAN 4.5).
 */
export function unwrapKey(
  wrapped: IWrappedKey,
  kek: Buffer,
  aad: string
): Buffer | undefined {
  const decipher = createDecipheriv(
    ALGORITHM,
    kek,
    Buffer.from(wrapped.iv, "base64"),
    { authTagLength: TAG_BYTES }
  );
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(Buffer.from(wrapped.tag, "base64"));
  const head = decipher.update(Buffer.from(wrapped.wrappedDek, "base64"));
  try {
    const tail = decipher.final();
    return takeKey(Buffer.concat([head, tail]));
  } catch {
    return undefined;
  } finally {
    wipe(head);
  }
}
