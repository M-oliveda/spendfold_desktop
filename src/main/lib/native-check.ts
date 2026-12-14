// `better-sqlite3` is the npm alias of better-sqlite3-multiple-ciphers
// (package.json, ADR 0001).
import { hashRawSync } from "@node-rs/argon2";
import Database from "better-sqlite3";

/** What {@link checkNativeModules} found. No secrets, safe to log. */
export interface INativeModulesReport {
  /** For example `SQLite3 Multiple Ciphers 2.7.1`. */
  readonly sqliteCipher: string;
  /** For example `3.54.1`. */
  readonly sqlite: string;
  /** Whether an Argon2id hash ran. */
  readonly argon2id: boolean;
}

/** Argon2id's output for the check: 16 bytes. */
const CHECK_HASH_BYTES = 16;

/**
 * Loads both native modules and runs each once, without touching the data
 * folder: an in-memory SQLite database and a tiny Argon2id hash. Called at
 * startup and logged, so the packaged smoke test proves the modules load
 * from the ASAR-unpacked folder on every OS (MASTERPLAN 4.1 and 7), and the
 * log tells which SQLite build a user runs.
 *
 * @throws Error when a module does not load or fails.
 */
export function checkNativeModules(): INativeModulesReport {
  const db = new Database(":memory:");
  try {
    const version = (sql: string): string =>
      String(db.prepare(sql).pluck().get());
    const sqliteCipher = version("SELECT sqlite3mc_version()");
    const sqlite = version("SELECT sqlite_version()");
    // Not a password hash: a fixed input with minimal cost parameters, only
    // to run the binary once. Argon2id is the library's default algorithm
    // (`Algorithm` is an ambient const enum, which verbatimModuleSyntax
    // cannot import).
    const hash = hashRawSync("spendfold", {
      salt: Buffer.alloc(16),
      memoryCost: 8,
      timeCost: 1,
      parallelism: 1,
      outputLen: CHECK_HASH_BYTES,
    });
    return {
      sqliteCipher,
      sqlite,
      argon2id: hash.length === CHECK_HASH_BYTES,
    };
  } finally {
    db.close();
  }
}
