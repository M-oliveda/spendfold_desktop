# 0002. Encrypt the database with SQLCipher 4 and a random data key

- Status: accepted (database part in the Phase 2 spike; key wrapping, the recovery key and sessions in Phase 5)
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
- Argon2id cost parameters, the keyring format and the recovery key are recorded below (Phase 5).
- Implemented in `src/main/db/client.ts`; tested in `src/main/db/db.test.ts` and `scripts/spike/native-check.ts`.

## Phase 5: key wrapping, recovery key and sessions

Decided with the owner on 2026-12-14 (coding plan defaults); implemented in `src/main/crypto/`, `src/main/session/` and `src/main/features/{setup,auth,users}/`.

- **Key-encryption keys:** `KEK = Argon2id(secret, salt)` with m = 64 MiB, t = 3, p = 1, a 16-byte random salt and a 32-byte output (`@node-rs/argon2` `hashRaw`, whose default algorithm is Argon2id; a test compares it with the `$argon2id$` string). It runs on libuv's thread pool, so main stays responsive. Each entry stores its own parameters, so the cost can rise later without breaking old entries. Tests pass a lower cost; the app has no setting or environment variable that lowers it.
- **Wrapping:** AES-256-GCM (`node:crypto`), 12-byte IV, 16-byte tag. The associated data binds each entry to its place: `spendfold-keyring:v1:user:<userId>` or `spendfold-keyring:v1:recovery`, so an entry copied to another account fails its tag check. A wrong secret fails the same check; there is no password hash to attack.
- **`keyring.json` (version 1):** `{ version, users: [{ userId, username, salt, kdf, iv, wrappedDek, tag }], recovery: { salt, kdf, iv, wrappedDek, tag } }`, validated with Zod on read (`SPF-1007` when damaged; never rewritten then). Usernames are in clear so sign-in can find the entry, as section 4.5 planned. Writes go to a flushed temporary file renamed over the old one. Database and keyring changes run in one database transaction whose last step writes the keyring, so a failed keyring write rolls the database back.
- **Data key in memory:** `Buffer.alloc` (never Node's pooled `allocUnsafe`), held only by the session store; lock, sleep, screen lock, auto-lock and quitting close the database and overwrite it with zeros. Passwords reach main as JavaScript strings, which cannot be wiped; they are never logged.
- **Recovery key:** 128 random bits as Crockford Base32, 26 characters shown as `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XX`; input ignores case, dashes and spaces and reads O as 0 and I/L as 1. Its 16 bytes go through the same Argon2id wrapping. The wizard shows it once with a Copy button (main writes it to the clipboard through `clipboard:writeRecoveryKey`, which accepts only recovery-key text, because the page's permissions are all denied), an "I have stored it" box, and two random groups to retype. It resets the password of an active administrator only; an admin creates a new one after confirming their password, and the old one stops working.
- **Setup is atomic:** `setup:prepare` keeps the new data key and recovery key in main; `setup:complete` writes `spendfold.db.partial` and `keyring.json.partial`, closes the database, renames the database and then the keyring. The keyring's arrival marks the folder as set up. A folder with only one of the two files is `incomplete` (`SPF-1006`) and is never repaired automatically, so nothing is deleted.
- **Sign-in:** an unknown username spends the same Argon2id work against a random salt, and every failure answers `SPF-3004`. After n failures in a row the next attempt waits 2^(n-1) seconds, at most 30 (`SPF-3010`); the counter is in memory, since the protection against offline guessing is Argon2id's cost. A failed sign-in cannot be audited: the database cannot be opened.
- **Password policy (O5):** 12 to 256 characters after NFC normalization, any characters, no composition rules, not equal to the username (NIST SP 800-63B style).
- **Auto-lock:** inactivity in Spendfold's own window (keyboard and pointer, reported at most every 30 seconds through `session:touch`), not the system's idle time. Electron's `powerMonitor` locks the session on `suspend` and on `lock-screen`, which Electron emits on macOS and Windows only ([power-monitor.md, v45.2.3](https://github.com/electron/electron/blob/v45.2.3/docs/api/power-monitor.md)), so on Linux only sleep locks it.
- Tested with real SQLCipher files and real Argon2id in `src/main/crypto/crypto.test.ts`, `src/main/features/{setup,auth,users}/*.test.ts`, `src/main/session/session.test.ts`, `src/main/dev/seed/seed-users.test.ts`, and end to end in `e2e/{setup,auth,users}.spec.ts`.
