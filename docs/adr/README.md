# Architecture decision records

Short records of the decisions that shape this project: the context, what was decided and what follows from it. `MASTERPLAN.md` section 2 keeps the full decision list (D1 to D34, deviations V1 to V8); these records explain the ones a reader is most likely to question. New records copy [the template](0000-template.md) and take the next number. A record is never rewritten after it is accepted; a new record supersedes it.

`MASTERPLAN.md` section 6 reserves numbers 0001 to 0009. Each record is written in the phase that settles it, so some numbers are still missing.

| #                                  | Decision                                                |
| ---------------------------------- | ------------------------------------------------------- |
| [0008](0008-docker-for-checks.md)  | Use Docker for checks only; package natively on each OS |
| [0009](0009-typescript-version.md) | Pin TypeScript 6.0 until the lint toolchain supports 7  |
