# 0010. Back up to one zip of stored entries, and import behind a journal

- Status: proposed
- Date: 2026-12-15
- Source: `MASTERPLAN.md` D21, section 4.10; Phase 9 owner decisions

## Context

The backup (D21) is one file that the user keeps elsewhere and imports on the same or another computer. It must stay encrypted, prove it can be opened before it replaces anything, never leave the data folder half replaced, and reject files it does not understand without trusting them. SaGip's backup copied the database onto itself (Appendix A).

Section 4.10 names `fflate` for the zip. Its streaming writer leaves each entry's CRC and sizes out of the local header and writes them after the data (a "data descriptor"), and its streaming reader then finds the end of such an entry by scanning the data for the descriptor's signature `PK\x07\x08`. An encrypted database is random bytes, which hold that signature by chance about once every 4 GiB, so a large backup would sometimes be cut short and refused as damaged. A test with the signature planted in a 1,000-byte entry read back 400 bytes.

## Decision

- **Format.** `Spendfold-backup-YYYY-MM-DD.spendfold` is a zip with exactly three **stored** (uncompressed) entries, without ZIP64, so a backup is smaller than 4 GiB (`SPF-5004`): `manifest.json`, `spendfold.db` (the encrypted copy written by `VACUUM INTO`, ADR 0003) and `keyring.json`. The manifest holds `format: "spendfold-backup"`, `formatVersion: 1`, the app version, the creation time, the **migration tags** the database has (its schema version) and the size and SHA-256 of the two data entries. Nothing in the file is in clear: the keyring only holds wrapped keys.
- **Writer.** A small store-only zip writer in `src/main/features/backup/bundle.ts` puts the CRC-32 (Node's `zlib.crc32`) and sizes in each local header and in the central directory. It reads the database copy twice: once for the digests the manifest needs, once to copy it, and checks that the two reads agree.
- **Reader.** fflate's streaming `Unzip` (0.8.4), which never scans when the local header has the sizes. The reader refuses an entry without sizes, an unknown, repeated, missing or compressed entry, a manifest over 64 KB, a keyring over 1 MB and a database of 4 GiB or more, counting the bytes itself. Each entry is hashed while it streams to a staging folder (`<data folder>/.import/<token>/`).
- **Checks before the password.** The manifest's format, sizes and hashes; its migrations must be this app's list or a prefix of it (an older backup is migrated on import, a newer one is `SPF-5003`, another line of the app `SPF-5001`); the keyring must parse, and its Argon2id cost may be at most four times the app's own, so a crafted file cannot make the app derive for minutes.
- **Import.** The staged backup is opened with the username and password of an **active administrator in the backup** (owner decision, Phase 9; `SPF-5008` otherwise), through the login delay. The staged copy is migrated, `PRAGMA integrity_check` reads every page (the SQLCipher format authenticates each page as it is read; SQLite3MultipleCiphers has no `cipher_integrity_check`), and the `IMPORT` audit event is written into it. Then the session closes and `swap.ts` replaces the files with renames only: an `import-journal.json` is written and flushed first, each live file becomes `*.previous`, each staged file becomes live, and deleting the journal is the commit point. Any failure renames the previous files back (`SPF-5005`) and signs the same account in again on the old data. A start-up that finds the journal rolls the import back before anything opens the database, and always clears `.import/`. One generation of `*.previous` files stays until the next import. After an import the app locks with the reason `import` and asks for an account from the backup.
- Staged backups are single use, named by a random 128-bit token, and forgotten when the dialog closes or the session locks (`SPF-5007` afterwards). One backup task runs at a time (`SPF-5006`).

## Consequences

- Any zip tool can list and extract a backup; nothing in it is readable without a password or the recovery key of the backup.
- The writer is about 100 lines of ours instead of a library call, and the reader still depends on fflate's behaviour with sizes in the header; `bundle.test.ts` pins both (data that looks like zip records, entries without sizes, compressed entries, files that are not zips).
- The export audit event is written after the backup file, so a failed export leaves no event, and the event is not inside the backup it describes.
- A backup made on a newer schema cannot be imported until the app is updated.
- Implemented in `src/main/features/backup/` (`bundle.ts`, `manifest.ts`, `swap.ts`, `service.ts`, `repository.ts`, `handlers.ts`), `src/main/db/migrations-info.ts`, `src/main/db/backup.ts` and `src/main/app/open-dialog.ts`; tested in `src/main/features/backup/*.test.ts` (every rename of the swap failing in turn, a crash recovered from the journal, a backup from the first migration migrated on import, damaged pages), `src/main/dev/seed/seed-backup.test.ts` (the seeded folder through a backup and back) and `e2e/backup.spec.ts`.
