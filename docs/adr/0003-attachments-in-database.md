# 0003. Store attachments as BLOBs in the encrypted database, and copy it with VACUUM INTO

- Status: proposed
- Date: 2026-12-10
- Source: `MASTERPLAN.md` D14, D21, sections 4.3 and 4.10; Phase 2 spike

## Context

Expenses carry receipts: images and PDFs (D14). SaGip moved the user's file and renamed it, and its backup copied the database onto itself (Appendix A). Files kept next to the database in `Documents` would be readable by anything on the machine and could be synced in clear by OneDrive or iCloud. The backup (D21, section 4.10) must produce one file that stays encrypted.

The backup copy had two candidates: SQLite's online backup API, and `VACUUM INTO` on the keyed connection (section 4.10, risk table in section 13).

## Decision

- Attachments are rows in `attachments` with the file bytes in a `content` BLOB, inside the encrypted database: encrypted for free, deleted with their expense (`ON DELETE CASCADE`), and included in every backup. The user's original file is copied, never moved.
- The encrypted copy for the backup export is written with **`VACUUM INTO`** on the keyed connection (`src/main/db/backup.ts`).

The spike (2026-12-10) found that `better-sqlite3`'s `.backup()` does not work on an encrypted database: SQLite3MultipleCiphers refuses with "backup is not supported with incompatible source and target databases" (`SQLITE_ERROR`), because the target file it creates has no key. It fails loudly rather than writing a plain copy. `VACUUM INTO` writes a compacted copy with the same cipher and key: it has no `SQLite format 3` header, contains none of the written text, opens with the key and is refused without it (`SQLITE_NOTADB`).

## Consequences

- Section 4.10 uses `VACUUM INTO`, not the online backup API. `VACUUM INTO` never overwrites an existing file, so the export writes to a new temporary path; a failure is `SPF-1004`.
- `VACUUM INTO` reads the whole database in one statement; with attachments up to 10 MB each, the export of a large database takes a moment and should show progress (Phase 9).
- The database grows with attachments; `secure_delete = ON` overwrites deleted content, and `VACUUM INTO` produces a compacted copy.
- **Phase 7 (2026-12-14):** files are checked by their signature, never their name or extension (PNG, JPEG, WebP, PDF; `src/shared/attachments.ts`), at most 10 MB each and 5 per expense, with no file twice in one expense (SHA-256), first in the renderer and again in main before the transaction (`SPF-4002` to `SPF-4005`). File names keep only their last path segment, without control or bidirectional-override characters, at most 255 characters. An expense and its attachment changes are saved in one IPC call and one transaction; five 10 MB files take about 0.4 seconds (e2e). The preview shows the decrypted bytes from memory only: images through a `blob:` URL (`img-src blob:`), PDFs drawn by PDF.js on canvases (ADR 0005); nothing is written to disk to show a file. "Save a copy" writes the decrypted file only where the user picks with the native save dialog.
- **Phase 9 (2026-12-15):** the backup export uses this copy (ADR 0010). `writeEncryptedCopy` now takes the Drizzle database and runs `VACUUM INTO` through it; the copy is written to a random `.backup-*.db` file in the data folder and deleted once the backup is written. The export shows an indeterminate status, without cancel (owner decision, Phase 9). On the seeded folder the round trip (export, inspect, import) is covered by `src/main/dev/seed/seed-backup.test.ts`.
- Implemented in `src/main/db/schema.ts` and `src/main/db/backup.ts`; tested in `src/main/db/db.test.ts` (BLOB round trip, cascade, encrypted copy).
