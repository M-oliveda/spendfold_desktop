# 0002. Encrypt the database with SQLCipher 4 and a random data key

- Status: proposed (database part; key wrapping, the recovery key and sessions are recorded in Phase 5)
- Date: 2026-12-10
- Source: `MASTERPLAN.md` D15, D16, section 4.5; Phase 2 spike

## Context

The data must be protected at rest (D15). Section 4.5 plans a random 32-byte data encryption key (DEK), wrapped per user with a key derived from the password by Argon2id, so the database key never depends on a password directly and changing a password only re-wraps the DEK. The file should stay readable with standard SQLCipher tools given the key, so a user is never locked into Spendfold to read their own data. The spike had to confirm the cipher format and that Argon2id works on every platform.

## Decision

- The database uses the **SQLCipher 4** format through SQLite3MultipleCiphers: `PRAGMA cipher = 'sqlcipher'` and `PRAGMA legacy = 4` before the key (defaults: 4096-byte pages, HMAC-SHA512, `kdf_iter` 256000 for passphrases).
- The DEK is given as a **raw key**, `PRAGMA key = "x'<64 hex digits>'"`, which skips SQLCipher's own passphrase derivation: the DEK is already random, and the password is stretched by Argon2id when the DEK is wrapped (Phase 5).
- A wrong key only shows on the first read (`SQLITE_NOTADB`), so `openDatabase` reads the schema at once and reports `SPF-1002`.
- Argon2id comes from `@node-rs/argon2` 2.2.2 (prebuilt Node-API binaries per platform). Argon2id is its default algorithm; the spike checks the encoded hash starts with `$argon2id$`.

## Consequences

- Spike results (2026-12-10): the file has no `SQLite format 3` header and contains none of the written text; the right key reopens it; a wrong key and a plain SQLite file are both refused with `SPF-1002`; Argon2id `hash` and `hashRaw` (32 bytes) work under Electron's Node.js and Node.js 26 on macOS arm64 and Linux arm64. CI covers Linux and Windows x64 and, advisorily, macOS arm64 and x64.
- **Still to check by hand (owner, macOS):** that the standard `sqlcipher` command-line tool opens a Spendfold file. With `brew install sqlcipher`, open a file written by the spike, then run `PRAGMA key = "x'<hex key>'";` and `SELECT name FROM sqlite_master;`. SQLCipher 4 is the CLI's default format, so no `cipher_compatibility` pragma should be needed. Record the result here.
- The hex form of the key is a JavaScript string for the duration of `openDatabase`; strings cannot be wiped. The caller owns the key `Buffer` and overwrites it on lock (section 4.5).
- Argon2id cost parameters (m = 64 MiB, t = 3, p = 1), the keyring format and the recovery key are Phase 5 and complete this record.
- Implemented in `src/main/db/client.ts`; tested in `src/main/db/db.test.ts` and `scripts/spike/native-check.ts`.
