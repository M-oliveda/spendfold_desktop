import { randomBytes } from "node:crypto";

import {
  decodeRecoveryKey,
  encodeRecoveryKey,
  RECOVERY_KEY_BYTES,
} from "../../shared/recovery-key.ts";

/** A new recovery key: its bytes (the KDF input) and its canonical text. */
export interface IRecoveryKey {
  readonly bytes: Buffer;
  readonly text: string;
}

/** Creates a recovery key from 128 random bits (MASTERPLAN 4.5). */
export function generateRecoveryKey(): IRecoveryKey {
  const bytes = randomBytes(RECOVERY_KEY_BYTES);
  return { bytes, text: encodeRecoveryKey(bytes) };
}

/** The KDF input of a normalized recovery key. */
export function recoveryKeyBytes(text: string): Buffer {
  return Buffer.from(decodeRecoveryKey(text));
}
