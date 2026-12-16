# Architecture decision records

Short records of the decisions that shape this project: the context, what was decided and what follows from it. `MASTERPLAN.md` section 2 keeps the full decision list (D1 to D34, deviations V1 to V8); these records explain the ones a reader is most likely to question. New records copy [the template](0000-template.md) and take the next number. A record is never rewritten after it is accepted; a new record supersedes it.

`MASTERPLAN.md` section 6 reserves numbers 0001 to 0009. Each record is written in the phase that settles it, so some numbers are still missing.

| #                                        | Decision                                                                           |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| [0001](0001-drizzle-orm.md)              | Use Drizzle ORM on an unlocked SQLCipher connection                                |
| [0002](0002-sqlcipher-and-argon2id.md)   | Encrypt the database with SQLCipher 4 and a random data key                        |
| [0003](0003-attachments-in-database.md)  | Store attachments as BLOBs in the encrypted database, and copy it with VACUUM INTO |
| [0004](0004-money-minor-units.md)        | Store money as integer minor units of one app-wide currency                        |
| [0005](0005-app-protocol-csp-fuses.md)   | Serve the renderer from app:// with a strict CSP, and lock the window down         |
| [0006](0006-typed-ipc-contract.md)       | Declare every IPC channel in one typed contract with result envelopes              |
| [0007](0007-unsigned-distribution.md)    | Distribute unsigned builds through GitHub, built once per run                      |
| [0008](0008-docker-for-checks.md)        | Use Docker for checks only; package natively on each OS                            |
| [0009](0009-typescript-version.md)       | Pin TypeScript 6.0 until the lint toolchain supports 7                             |
| [0010](0010-backup-format-and-import.md) | Back up to one zip of stored entries, and import behind a journal                  |
