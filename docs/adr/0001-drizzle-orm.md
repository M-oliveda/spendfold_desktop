# 0001. Use Drizzle ORM on an unlocked SQLCipher connection

- Status: proposed
- Date: 2026-12-10
- Source: `MASTERPLAN.md` D9, deviation V2, section 4.3; Phase 2 spike

## Context

The charter names Prisma for Node.js databases. Spendfold's database is one SQLCipher-encrypted SQLite file (D15) that must be unlocked with a key derived per user before anything reads it, and migrated right after unlock on the user's machine. Prisma's engines open their own connection from a URL: they cannot take a connection the app has already keyed with `PRAGMA key`, and its migration engine cannot open an encrypted file.

## Decision

Use Drizzle ORM (`drizzle-orm` 0.45.4) on `better-sqlite3-multiple-ciphers` 13.2.0, with `drizzle-kit` 0.31.11 to generate SQL migrations.

- `src/main/db/client.ts` opens the file, sets the SQLCipher 4 cipher, applies the key and checks it, sets the connection pragmas, then hands the open connection to Drizzle (`drizzle({ client })`) and applies pending migrations with `migrate()` ([Drizzle: SQLite get started](https://orm.drizzle.team/docs/get-started-sqlite), [migrations](https://orm.drizzle.team/docs/migrations)).
- The schema (`src/main/db/schema.ts`) is the full 1.0.0 data model of section 4.3, except `budgets` (1.1.0), in the first migration `drizzle/0000_initial.sql` (owner decision, Phase 2).
- `better-sqlite3` is an npm alias of `better-sqlite3-multiple-ciphers` in `package.json`. Drizzle's driver imports `better-sqlite3` by name, even when it is given a connection, so the alias makes Drizzle and the app load one SQLCipher-capable build. A build-tool alias would not help the seed script, which runs on plain Node.js (O4).

## Consequences

- Migrations are generated without a database (`npx drizzle-kit generate`), committed under `drizzle/`, and never edited once released.
- The spike (`scripts/spike/native-check.ts`) passed on 2026-12-10 under Electron 45.7.0 (Node.js 24.23.0) on macOS arm64 and in the Linux arm64 container, and under Node.js 26.13.1 on both. CI runs it on Linux and Windows x64 (gating) and on macOS arm64 and x64 (advisory): the `native-spike-*` jobs in `.github/workflows/ci.yml`.
- `better-sqlite3-multiple-ciphers` 13 ships prebuilt Node-API binaries for Linux (glibc and musl), macOS and Windows on x64 and arm64. Node-API is ABI-stable, so one binary loads under Node.js and under Electron: the Node-versus-Electron rebuild that ADR 0008 plans for is not needed for this module. The package's implicit `node-gyp rebuild` is denied in `allowScripts` (npm 11 blocks dependency install scripts unless allowed), so it never compiles from source and always uses the prebuild.
- `drizzle-kit` pulls an old `esbuild` through `@esbuild-kit/*`, which `npm audit` reports as moderate (GHSA-67mh-4wv8-2f99, esbuild's dev server). It is a development tool that never starts that server; the runtime audit (`npm audit --omit=dev`) is clean. Revisit when `drizzle-kit` drops `@esbuild-kit`.
- Implemented in `src/main/db/`, `drizzle.config.ts` and `drizzle/`; tested in `src/main/db/db.test.ts` against real encrypted files.
