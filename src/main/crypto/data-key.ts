import { randomFillSync } from "node:crypto";

/** Length of the data encryption key (DEK), in bytes (MASTERPLAN 4.5). */
export const DEK_BYTES = 32;

/**
 * Creates a random data encryption key. `Buffer.alloc` gives the key its own
 * memory (never Node's shared pool for small buffers), so {@link wipe}
 * overwrites only the key.
 */
export function createDataKey(): Buffer {
  return randomFillSync(Buffer.alloc(DEK_BYTES));
}

/** Copies key material into its own buffer, then wipes the source. */
export function takeKey(source: Buffer): Buffer {
  const key = Buffer.alloc(source.length);
  source.copy(key);
  wipe(source);
  return key;
}

/**
 * Overwrites key material with zeros (MASTERPLAN 4.5: lock overwrites the
 * key buffer). Strings cannot be wiped, which is why keys stay in buffers.
 */
export function wipe(buffer: Buffer): void {
  buffer.fill(0);
}
