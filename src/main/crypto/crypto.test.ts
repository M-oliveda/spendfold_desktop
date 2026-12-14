import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { hash } from "@node-rs/argon2";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ERROR_CODES } from "../../shared/errors.ts";
import {
  formatRecoveryKey,
  normalizeRecoveryKey,
} from "../../shared/recovery-key.ts";
import { AppError } from "../lib/app-error.ts";
import { createDataKey, DEK_BYTES, takeKey, wipe } from "./data-key.ts";
import { deriveKek, KDF_PARAMS, KEK_BYTES } from "./kdf.ts";
import {
  findUserEntry,
  openEntry,
  readKeyring,
  RECOVERY_AAD,
  sealEntry,
  spendDecoyWork,
  userAad,
  withoutUser,
  withUserEntry,
  writeKeyring,
} from "./keyring.ts";
import { generateRecoveryKey, recoveryKeyBytes } from "./recovery-key.ts";
import { unwrapKey, wrapKey } from "./wrap.ts";

import type { Keyring, UserKeyEntry } from "./keyring.ts";

// Real Argon2id with test-only low cost (MASTERPLAN 7).
const TEST_KDF = { memoryCost: 1024, timeCost: 1, parallelism: 1 };

describe("deriveKek", () => {
  it("is Argon2id: matches the hash in a $argon2id$ string", async () => {
    const salt = Buffer.alloc(16, 7);
    const kek = await deriveKek("correct horse", salt, TEST_KDF);
    const encoded = await hash("correct horse", { ...TEST_KDF, salt });
    expect(encoded.startsWith("$argon2id$")).toBe(true);
    const last = encoded.split("$").at(-1) ?? "";
    expect(kek.toString("base64").replace(/=+$/u, "")).toBe(last);
    expect(kek).toHaveLength(KEK_BYTES);
  });

  it("depends on the salt and the secret", async () => {
    const a = await deriveKek("pw", Buffer.alloc(16, 1), TEST_KDF);
    const b = await deriveKek("pw", Buffer.alloc(16, 2), TEST_KDF);
    const c = await deriveKek("pW", Buffer.alloc(16, 1), TEST_KDF);
    expect(a.equals(b)).toBe(false);
    expect(a.equals(c)).toBe(false);
  });

  it("uses the production cost from MASTERPLAN 4.5", () => {
    expect(KDF_PARAMS).toStrictEqual({
      memoryCost: 65_536,
      timeCost: 3,
      parallelism: 1,
    });
  });
});

describe("data key", () => {
  it("creates distinct 32-byte keys and wipes them", () => {
    const a = createDataKey();
    const b = createDataKey();
    expect(a).toHaveLength(DEK_BYTES);
    expect(a.equals(b)).toBe(false);
    wipe(a);
    expect(a.every((byte) => byte === 0)).toBe(true);
  });

  it("moves key material into its own buffer", () => {
    const source = Buffer.from([1, 2, 3]);
    const key = takeKey(source);
    expect([...key]).toStrictEqual([1, 2, 3]);
    expect([...source]).toStrictEqual([0, 0, 0]);
  });
});

describe("wrapKey and unwrapKey", () => {
  const kek = Buffer.alloc(32, 9);

  it("round-trips the data key", () => {
    const dek = createDataKey();
    const wrapped = wrapKey(dek, kek, "aad");
    expect(unwrapKey(wrapped, kek, "aad")?.equals(dek)).toBe(true);
  });

  it("refuses a wrong key, other associated data or an edited tag", () => {
    const wrapped = wrapKey(createDataKey(), kek, "aad");
    expect(unwrapKey(wrapped, Buffer.alloc(32, 8), "aad")).toBeUndefined();
    expect(unwrapKey(wrapped, kek, "other")).toBeUndefined();
    const tag = Buffer.from(wrapped.tag, "base64");
    tag[0] = (tag[0] ?? 0) ^ 1;
    expect(
      unwrapKey({ ...wrapped, tag: tag.toString("base64") }, kek, "aad")
    ).toBeUndefined();
  });
});

describe("recovery key", () => {
  it("generates 128 bits that round-trip through the text form", () => {
    const key = generateRecoveryKey();
    expect(key.bytes).toHaveLength(16);
    expect(normalizeRecoveryKey(formatRecoveryKey(key.text))).toBe(key.text);
    expect(recoveryKeyBytes(key.text).equals(key.bytes)).toBe(true);
  });
});

describe("keyring entries", () => {
  it("seals and opens an entry with the right secret and associated data", async () => {
    const dek = createDataKey();
    const entry = await sealEntry(dek, "a long password", userAad(1), TEST_KDF);
    expect(entry.kdf).toStrictEqual(TEST_KDF);
    expect(
      (await openEntry(entry, "a long password", userAad(1)))?.equals(dek)
    ).toBe(true);
    expect(
      await openEntry(entry, "wrong password!", userAad(1))
    ).toBeUndefined();
    // An entry moved to another account does not open.
    expect(
      await openEntry(entry, "a long password", userAad(2))
    ).toBeUndefined();
  });

  it("seals with the recovery key's bytes", async () => {
    const dek = createDataKey();
    const recovery = generateRecoveryKey();
    const entry = await sealEntry(dek, recovery.bytes, RECOVERY_AAD, TEST_KDF);
    expect(
      (await openEntry(entry, recovery.bytes, RECOVERY_AAD))?.equals(dek)
    ).toBe(true);
  });

  it("spends decoy work without failing", async () => {
    await expect(spendDecoyWork("anything", TEST_KDF)).resolves.toBeUndefined();
  });
});

describe("keyring file", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "spendfold-keyring-"));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  async function sample(): Promise<Keyring> {
    const dek = createDataKey();
    const recovery = await sealEntry(dek, "recovery", RECOVERY_AAD, TEST_KDF);
    const user: UserKeyEntry = {
      userId: 1,
      username: "ana",
      ...(await sealEntry(dek, "password-one", userAad(1), TEST_KDF)),
    };
    return { version: 1, users: [user], recovery };
  }

  it("is missing until written, then round-trips", async () => {
    const file = join(dir, "keyring.json");
    expect(readKeyring(file)).toBeUndefined();
    const keyring = await sample();
    writeKeyring(file, keyring);
    expect(readKeyring(file)).toStrictEqual(keyring);
    expect(JSON.parse(await readFile(file, "utf8"))).toStrictEqual(keyring);
    // No temporary file is left behind.
    await expect(stat(`${file}.tmp`)).rejects.toThrow();
  });

  it("reports a damaged or unreadable file as KEYRING_CORRUPT", async () => {
    const file = join(dir, "keyring.json");
    await writeFile(file, "{ not json", "utf8");
    expect(() => readKeyring(file)).toThrow(AppError);
    await writeFile(file, JSON.stringify({ version: 2 }), "utf8");
    try {
      readKeyring(file);
      expect.unreachable();
    } catch (error) {
      expect(error).toMatchObject({ code: ERROR_CODES.KEYRING_CORRUPT });
    }
    const folder = join(dir, "folder");
    await mkdir(folder);
    expect(() => readKeyring(folder)).toThrow(AppError);
  });

  it("refuses to write an invalid keyring", async () => {
    const keyring = await sample();
    expect(() => {
      writeKeyring(join(dir, "k.json"), {
        ...keyring,
        users: [],
        recovery: { ...keyring.recovery, iv: "" },
      });
    }).toThrow();
  });

  it("finds, replaces and removes account entries", async () => {
    const keyring = await sample();
    const ana = findUserEntry(keyring, "ana");
    expect(ana?.userId).toBe(1);
    expect(findUserEntry(keyring, "bob")).toBeUndefined();
    if (ana === undefined) {
      throw new Error("missing entry");
    }
    const bob: UserKeyEntry = { ...ana, userId: 2, username: "bob" };
    const both = withUserEntry(keyring, bob);
    expect(both.users.map((entry) => entry.username)).toStrictEqual([
      "ana",
      "bob",
    ]);
    const replaced = withUserEntry(both, { ...ana, salt: bob.salt });
    expect(replaced.users).toHaveLength(2);
    expect(
      withoutUser(both, 1).users.map((entry) => entry.userId)
    ).toStrictEqual([2]);
  });
});
