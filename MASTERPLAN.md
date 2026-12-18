# MASTERPLAN: Spendfold

Spendfold is an offline, single-machine desktop application for recording and analysing expenses, organised as **Families → Classes → Expenses**. It is a full redesign of _SaGip_, a Windows Forms application the owner wrote in 2017, built to showcase senior-level desktop engineering on Electron and Node.js.

| Item          | Value                                                                 |
| ------------- | --------------------------------------------------------------------- |
| Product name  | Spendfold                                                             |
| App ID        | `dev.moliveda.spendfold`                                              |
| Product type  | `desktop`                                                             |
| Repository    | `spendfold_desktop` (public, GitHub owner `M-oliveda`, owner-created) |
| First release | `1.0.0`                                                               |
| License       | AGPL-3.0-only                                                         |
| Author        | Mauricio Oliveda                                                      |

Reference project for tooling, process and conventions: [moliveda_web](https://github.com/M-oliveda/moliveda_web). Design system: [origin-ui](https://github.com/M-oliveda/origin-ui_web).

---

## 1. Goals and non-goals

### Goals

- Keep every SaGip core feature (accounts, families, classes, expenses with receipts, filtered lists, printing, PDF, backup and restore, help) and fix its known defects (section 13, Appendix A).
- Run on **Windows, macOS and Linux** with one codebase.
- Ship in **English (default), Spanish, French and Portuguese**, including the in-app help.
- Protect the data at rest: an encrypted SQLite database whose key is derived from the user's password, with a recovery key.
- Show clean, auditable engineering in a public repository: strict TypeScript, a typed and validated IPC contract, 100% unit and integration coverage, Playwright end-to-end tests on all three operating systems, mutation testing, reproducible CI builds.
- Produce a ready-to-download build for **every environment** (preview, development, staging, production).
- Send nothing over the network except the update check (D25, section 2.4).

### Non-goals (for v1.0.0)

- No server, no cloud sync, no telemetry, no crash upload, no analytics.
- No multi-currency conversion or exchange rates (one app-wide currency, D12).
- No code signing or notarization (free project, D24).
- No automatic backups (manual export and import only, D21).
- No import of SaGip `.db` files.
- No outside contributions (personal showcase): no `CONTRIBUTING.md`, no issue templates.

---

## 2. Decisions

### 2.1 Confirmed with the owner

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | New project, version `1.0.0`, complete redesign. Built in the new folder `spendfold_desktop`; the C# code is deleted by the owner once this project is finished.                                                                                                                                                                                                                                                       |
| D2  | Product name **Spendfold** (renamed from SaGip). Open source under **AGPL-3.0-only**. No serial key. The app credits the author ("Developed by Mauricio Oliveda") in About and Help.                                                                                                                                                                                                                                   |
| D3  | Targets: Windows, macOS (Intel and Apple Silicon), Linux.                                                                                                                                                                                                                                                                                                                                                              |
| D4  | Locales: `en` (default), `es`, `fr`, `pt`. In-app help is translated too.                                                                                                                                                                                                                                                                                                                                              |
| D5  | Single user at a time, offline, one machine. Several local accounts with roles are allowed (D16).                                                                                                                                                                                                                                                                                                                      |
| D6  | **Electron** with a **React + Vite SPA** renderer. Expo is not used (it does not target desktop).                                                                                                                                                                                                                                                                                                                      |
| D7  | One window with in-app navigation, dialogs and side sheets.                                                                                                                                                                                                                                                                                                                                                            |
| D8  | **SQLite, one database file** for all data. Dates filter the data; there is no per-month database.                                                                                                                                                                                                                                                                                                                     |
| D9  | **Drizzle ORM** on `better-sqlite3-multiple-ciphers` (Prisma cannot open an already-unlocked SQLCipher connection or migrate an encrypted file; see ADR 0001).                                                                                                                                                                                                                                                         |
| D10 | Real foreign keys (`ON DELETE RESTRICT`); renames never orphan rows; IDs are never renumbered.                                                                                                                                                                                                                                                                                                                         |
| D11 | Family names and class names are each **unique across the app** (case-insensitive), as in SaGip.                                                                                                                                                                                                                                                                                                                       |
| D12 | **One app-wide currency** (ISO 4217), chosen at setup and changeable in Settings. Amounts are stored as **integers in the currency's minor unit** (cents for USD/EUR, units for JPY). Users type and read normal decimals.                                                                                                                                                                                             |
| D13 | Dates are stored as ISO `YYYY-MM-DD` and displayed with the **operating system's regional format**, independent of the UI language.                                                                                                                                                                                                                                                                                    |
| D14 | Receipts: a **receipt number** (text) separate from **attachments** (files). Several attachments per expense; images and PDFs; the user's original file is always **copied**, never moved.                                                                                                                                                                                                                             |
| D15 | Encryption at rest with **SQLCipher**, key derived from the password (key wrapping, section 4.5).                                                                                                                                                                                                                                                                                                                      |
| D16 | Local accounts with roles `ADMIN`, `EDITOR`, `VIEWER`; passwords processed with **Argon2id**; auto-lock after inactivity; a **recovery key** shown once at setup.                                                                                                                                                                                                                                                      |
| D17 | **No default credentials.** The first launch runs a setup wizard that creates the first admin.                                                                                                                                                                                                                                                                                                                         |
| D18 | UI built directly in code with **origin-ui** (shadcn `base-nova` on Base UI), copied into the repo like `moliveda_web` did. No separate design tool.                                                                                                                                                                                                                                                                   |
| D19 | Libraries: TanStack Query (over IPC), TanStack Table, Zustand, React Hook Form + Zod, Tailwind CSS 4, Recharts (origin-ui charts), React Router, i18next.                                                                                                                                                                                                                                                              |
| D20 | Logging with **Winston** to rotating local files. Nothing is sent anywhere.                                                                                                                                                                                                                                                                                                                                            |
| D21 | Backup: **manual Export / Import** of the data. No automatic or scheduled backups.                                                                                                                                                                                                                                                                                                                                     |
| D22 | Printing through the system print dialog (`webContents.print`) and PDF through `webContents.printToPDF`, both from an HTML report. Replaces DGVPrinter and iTextSharp.                                                                                                                                                                                                                                                 |
| D23 | Latest stable versions of every tool, pinned exactly (section 3).                                                                                                                                                                                                                                                                                                                                                      |
| D24 | No code-signing certificates. Builds are unsigned (ad-hoc signed on macOS); OS warnings are documented for users.                                                                                                                                                                                                                                                                                                      |
| D25 | Auto-update on Windows (NSIS) and Linux (AppImage). On macOS (and `.deb`) the app shows "A new version is available" with a link to the release page.                                                                                                                                                                                                                                                                  |
| D26 | Installer delivery: preview and development builds as **GitHub Actions artifacts**; staging as a GitHub **pre-release** `vX.Y.Z-rc.N`; production as a GitHub **release** `vX.Y.Z`.                                                                                                                                                                                                                                    |
| D27 | The Windows installer lets the user choose **all users** or **only me**.                                                                                                                                                                                                                                                                                                                                               |
| D28 | Data folder: `Documents/Spendfold` (section 4.4).                                                                                                                                                                                                                                                                                                                                                                      |
| D29 | Lists use **free ranges** (period, amounts) with pagination instead of fixed presets. The default period is the current month, with a period selector.                                                                                                                                                                                                                                                                 |
| D30 | Keep "hide row before printing" (excludes a row from the current printout without deleting it).                                                                                                                                                                                                                                                                                                                        |
| D31 | Reuse as much of `moliveda_web`'s process as possible: `AGENTS.md` (copied and adapted) with its Mandatory Rules, `CLAUDE.md` symlink, Husky, Gitmoji, signed commits, gitleaks, CODEOWNERS, Dependabot, REUSE, CodeQL, Scorecard, Stryker, ADRs.                                                                                                                                                                      |
| D32 | Testing: 100% coverage gate on unit and integration tests, real SQLite in integration tests, Playwright end-to-end tests on Electron.                                                                                                                                                                                                                                                                                  |
| D33 | Checks run in Docker Compose. Packaging, launching the GUI, and end-to-end tests on Windows and macOS are host-only exceptions.                                                                                                                                                                                                                                                                                        |
| D34 | **Development seed** (section 8.1): a CLI script (`npm run db:seed`), never in any installer, builds one deterministic `large` dataset through the setup and feature services. Seed passwords come only from `SPENDFOLD_SEED_PASSWORD`.                                                                                                                                                                                |
| D35 | macOS end-to-end tests are verified locally on the owner's Mac (`npm run test:e2e`) before merging and releasing. CI also runs them on pushes to `main`, `develop`, `release/**` and `hotfix/**` as an **advisory** job that never gates `CI passed`: GitHub's arm64 macOS runners often have no capacity, and a job no runner picks up is cancelled after about 15 minutes. Pull requests run Linux and Windows only. |

### 2.2 Recommended features accepted by the owner

| #   | Feature                                                                                                              | Release |
| --- | -------------------------------------------------------------------------------------------------------------------- | ------- |
| F1  | Dashboard: month total, change against the previous month, top families and classes, 12-month trend, recent expenses | 1.0.0   |
| F2  | Reports across any period, grouped by family, class or month                                                         | 1.0.0   |
| F3  | CSV export of lists and reports                                                                                      | 1.0.0   |
| F4  | Command palette (`Ctrl/Cmd+K`) and keyboard shortcuts                                                                | 1.0.0   |
| F5  | Audit log of who created, changed or deleted what (admin only)                                                       | 1.0.0   |
| F6  | Light, dark and system themes                                                                                        | 1.0.0   |
| F7  | Monthly budgets per family with in-app alerts                                                                        | 1.1.0   |
| F8  | Excel (`.xlsx`) export                                                                                               | 1.1.0   |

### 2.3 Open items

| #   | Item                                                                                                                                                                                                                                                                                                                                                                                                     | Needed before |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| O1  | ~~Name check~~ **Resolved:** "Expensia" and "Outlay" were already used by expense apps; the owner chose **Spendfold** (no exact match found on 2026-12-04; closest names are Fold and Spendful).                                                                                                                                                                                                         | Done          |
| O2  | GitHub repository created by the owner (`M-oliveda/spendfold_desktop`, public), with `main` and `develop`.                                                                                                                                                                                                                                                                                               | Phase 0       |
| O3  | ~~`rc` update channel~~ **Resolved (Phase 3):** `electron-updater`'s GitHub provider treats `rc` as a custom channel: a build whose version is `X.Y.Z-rc.N`, with `allowPrerelease`, takes the newest release tagged `-rc.*` and reads `rc*.yml`, which electron-builder writes with `publish.channel: rc` (ADR 0007). No `-beta` fallback. A live check follows with the deferred `release/0.1.0` test. | Done          |
| O4  | ~~How Node runs TypeScript scripts~~ **Resolved (Phase 2):** Node's built-in type stripping, no `tsx`. Relative imports name their `.ts` file (enforced by `import-x/extensions`), with `allowImportingTsExtensions` and `erasableSyntaxOnly`. Electron 45's own Node.js (24.23.0) strips types too, so the `ELECTRON_RUN_AS_NODE` host fallback works.                                                  | Done          |
| O5  | ~~Password policy~~ **Resolved (Phase 5):** 12 to 256 characters after NFC normalization, any characters, no composition rules, not equal to the username (NIST SP 800-63B style), in `src/shared/schemas/auth.ts` for the wizard, user management and the seed (ADR 0002).                                                                                                                              | Done          |

### 2.4 Assumptions (change them by telling the owner's agent)

- The currency can be changed only while no expenses exist, because the meaning of a stored minor unit depends on the currency (USD cents ≠ JPY yen).
- The UI language defaults to the OS language when supported, else English. Language and theme are app-wide (not per user) so the lock screen is already translated.
- The update check runs at startup and can be turned off in Settings. It downloads release metadata from GitHub and sends no user data.
- Auto-lock defaults to 15 minutes of inactivity (configurable 1–120, or off). Inactivity means no keyboard or pointer use in Spendfold's window, not the system's idle time (owner decision, Phase 5).
- Attachments: PNG, JPEG, WebP and PDF only, at most 10 MB each and 5 per expense, checked by file signature, not by extension.

---

## 3. Tech stack

Versions observed on 2026-12-04 and re-checked on 2026-12-10, when Phase 1 pinned them exactly (no `^`) in `package.json`. Dependabot proposes upgrades.

| Area          | Choice                                                                                                                                 | Version seen                                                   |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Runtime       | Electron                                                                                                                               | 45.7.0                                                         |
| Tooling Node  | Node.js (same major as `moliveda_web`), npm                                                                                            | 26.x                                                           |
| Build         | electron-vite + Vite                                                                                                                   | 6.0.0 / 8.4.2                                                  |
| Packaging     | electron-builder                                                                                                                       | 26.18.0                                                        |
| Updates       | electron-updater                                                                                                                       | 6.8.11                                                         |
| Language      | TypeScript `strict` (see note)                                                                                                         | 6.0.3                                                          |
| UI            | React, React Router, Tailwind CSS 4, origin-ui (`@base-ui/react`), lucide-react                                                        | 19.3.1 / 8.5.3 / 4.3.5 / 1.9.0                                 |
| Data fetching | TanStack Query (IPC transport)                                                                                                         | 5.108.4                                                        |
| Tables        | TanStack Table                                                                                                                         | 9.3.1                                                          |
| State         | Zustand (`src/renderer/src/stores/`)                                                                                                   | 5.1.0                                                          |
| Forms         | React Hook Form + `@hookform/resolvers` + Zod                                                                                          | 7.92.0 / 4.6.7                                                 |
| i18n          | i18next + react-i18next (main and renderer)                                                                                            | 27.2.11 / 18.0.3                                               |
| Charts        | Recharts (through origin-ui `chart`)                                                                                                   | 3.11.3                                                         |
| Date picker   | React DayPicker (through origin-ui `calendar`, adapted to v10; labels through `Intl`, first weekday from the OS regional format)       | 10.0.3                                                         |
| PDF preview   | PDF.js (`pdfjs-dist`, canvas only, bundled worker, no WebAssembly; development dependency bundled by Vite, ADR 0005)                   | 6.5.438                                                        |
| Database      | `better-sqlite3-multiple-ciphers` (installed as the npm alias `better-sqlite3`, ADR 0001) + Drizzle ORM + drizzle-kit                  | 13.2.0 / 0.45.4 / 0.31.11                                      |
| Password KDF  | `@node-rs/argon2` (Argon2id, prebuilt binaries)                                                                                        | 2.2.2                                                          |
| Logging       | Winston + `winston-daily-rotate-file`                                                                                                  | 3.19.0 / 5.0.0                                                 |
| Zip (backup)  | `fflate` (pure JavaScript)                                                                                                             | 0.8.4                                                          |
| Help content  | `react-markdown` (no raw HTML, no images; Markdown bundled at build time)                                                              | 10.1.0                                                         |
| Excel (1.1.0) | `exceljs`                                                                                                                              | 4.4.0                                                          |
| Tests         | Vitest, Testing Library, jsdom, Playwright (`_electron`), `@axe-core/playwright`, Stryker                                              | Vitest 5.1.2, Playwright 1.65.2, Stryker 10.1.1, others latest |
| Lint          | ESLint (see note)                                                                                                                      | 9.39.5                                                         |
| Quality       | ESLint (flat config, `typescript-eslint`, `eslint-plugin-boundaries`, Airbnb-equivalent rules), Prettier, Husky, lint-staged, gitleaks | –                                                              |

**TypeScript and ESLint note:** npm already lists TypeScript 7 (the native compiler) and ESLint 10. On 2026-12-10 `typescript-eslint` accepts only `typescript <6.1.0`, and `eslint-plugin-react` and `eslint-plugin-jsx-a11y` accept only ESLint up to 9, so Phase 1 pins TypeScript 6.0.3 and ESLint 9.39.5, like `moliveda_web` (ADR 0009). Both are revisited when those peer ranges widen.

---

## 4. Architecture

```mermaid
flowchart LR
    R["Renderer<br/>React SPA, sandboxed<br/>(Router, origin-ui, TanStack Query,<br/>Zustand stores, i18next)"]
    P["Preload<br/>(sandboxed)<br/>contextBridge.exposeInMainWorld<br/>typed API from IPC contract"]
    M["Main process<br/>(Node.js, privileged)<br/>IPC router, services + repositories,<br/>session, crypto/keyring, updater,<br/>logger, i18n"]
    DB[("spendfold.db<br/>SQLCipher")]
    K["keyring.json<br/>wrapped DEK"]
    L["logs/<br/>Winston JSON"]
    S["src/shared/<br/>IPC contract, Zod schemas,<br/>money, dates, error codes, roles"]

    R -->|"window.spendfold.*"| P
    P -->|"ipcRenderer.invoke<br/>(allow-listed channels)"| M
    M --> DB
    M --> K
    M --> L
    R -.-> S
    P -.-> S
    M -.-> S

    style S fill:#e1f5ff,stroke:#0066cc
```

### 4.1 Process model and security baseline

- Every `BrowserWindow`: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`, `spellcheck` per locale, no `@electron/remote`.
- The renderer loads from a custom privileged scheme **`app://spendfold/`** (registered with `protocol.handle`) instead of `file://`. Paths resolve only inside the packaged renderer folder (path traversal rejected).
- **Content-Security-Policy** set on every response of `app://`: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; connect-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`. Fonts are bundled (`@fontsource`), no remote resources. **Dev mode** (`npm run dev`, owner decision in Phase 2) sends the same policy from the Vite dev server plus a nonce, new per dev server start, on `script-src` and `style-src` (Vite's `html.cspNonce` puts it on every script and style it injects) and `connect-src 'self'` for hot reload; never `'unsafe-inline'` or `'unsafe-eval'` (ADR 0005). Because `script-src` forbids `eval`, Zod runs with `z.config({ jitless: true })` (as in `moliveda_web`), and no dependency may inject `<style>` elements at runtime: the Phase 2 spike found Recharts clean, Base UI clean with `CSPProvider disableStyleElements`, and `sonner` always injecting a blocked `<style>`, so toasts use Base UI's Toast (owner decision, Phase 4, ADR 0005). The Phase 7 spike found React DayPicker and PDF.js clean as well (PDF.js with its worker served from `app://` and `useWasm: false`, because WebAssembly would need `'wasm-unsafe-eval'`).
- Navigation locked: `will-navigate` and `will-redirect` denied outside `app://spendfold/`; `setWindowOpenHandler` denies every popup and opens only allow-listed `https://` links (the GitHub repository and releases) with `shell.openExternal`.
- `session.setPermissionRequestHandler` and `setPermissionCheckHandler` deny everything (no camera, microphone, notifications from web content, geolocation).
- **Electron Fuses** (electron-builder's `electronFuses` at packaging, ADR 0005): `RunAsNode` off, `EnableNodeOptionsEnvironmentVariable` off, `EnableNodeCliInspectArguments` off, `EnableCookieEncryption` on, `EnableEmbeddedAsarIntegrityValidation` on (enforced on macOS and Windows), `OnlyLoadAppFromAsar` on, `LoadBrowserProcessSpecificV8Snapshot` off, `GrantFileProtocolExtraPrivileges` off (added in Phase 3: the renderer never uses `file://`). The packaged smoke test reads them back from every build.
- Native modules (`better-sqlite3-multiple-ciphers`, `@node-rs/argon2`) are unpacked from the ASAR (`asarUnpack`) and loaded only in the main process.
- `app.requestSingleInstanceLock()`: a second launch focuses the existing window (the database must have one writer).

### 4.2 Typed IPC contract

One contract in `src/shared/ipc/contract.ts` lists every channel with its input schema, output schema and required role. The main router, the preload API and the renderer client are all derived from it, so a channel cannot exist in one layer only.

```ts
// src/shared/ipc/contract.ts (shape only)
export const ipcContract = {
  "expenses:list": {
    input: expenseListQuerySchema,
    output: pagedSchema(expenseRowSchema),
    access: "VIEWER",
  },
  "expenses:create": {
    input: expenseCreateSchema,
    output: expenseSchema,
    access: "EDITOR",
  },
} as const satisfies IpcContract;
```

Router rules (in this order) for every `ipcMain.handle`:

1. **Sender check:** reject unless `event.senderFrame` belongs to the main window and its URL is `app://spendfold/…`.
2. **Channel allow-list:** only channels in the contract are registered; anything else is never handled.
3. **Input validation** with the channel's Zod schema (`safeParse`); failure returns `VALIDATION_FAILED` with field issues.
4. **Session and role check:** each channel has an access level: `PUBLIC` (works while locked: app info, logging, sign-in; owner decision in Phase 2) or the least role it needs. Locked session → `SESSION_LOCKED`; insufficient role → `FORBIDDEN`. Roles never come from the renderer.
5. **Service call** with a per-call correlation id for logs.
6. **Output validation** in development and tests (catches leaks such as returning a password field).
7. **Result envelope:** `{ ok: true, data } | { ok: false, error: { code, params } }`. Electron loses custom `Error` properties across IPC, so errors travel as data and the renderer maps `code` to a translated message.

One-way events (main → renderer) are also in the contract: `session:locked`, `update:available`, `menu:command`.

**Two windows (Phase 8, owner decision):** each channel names the window that may call it (`sender`, the main window by default). The hidden print window (section 4.8) has its own preload, which exposes only `window.spendfoldPrint` with the `printout:*` channels; the sender check (step 1) compares the caller's frame with that window's, so the main window cannot call `printout:*` and the print window cannot call anything else (ADR 0006).

### 4.3 Data model (Drizzle, `src/main/db/schema.ts`)

Tables are `snake_case`, plural; models are PascalCase; enums are UPPERCASE strings. Migrations are generated with `drizzle-kit generate` (no database connection needed), committed under `drizzle/`, shipped in the app resources and applied at runtime with Drizzle's `migrate()` right after unlock.

| Table             | Columns (constraints)                                                                                                                                                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`           | `id` PK · `username` UNIQUE COLLATE NOCASE · `display_name` · `role` CHECK IN (`ADMIN`,`EDITOR`,`VIEWER`) · `must_change_password` · `is_active` · `last_login_at` · `created_at` · `updated_at`                                                                             |
| `settings`        | single row: `currency` (ISO 4217) · `report_title` · `auto_lock_minutes` · `update_check_enabled` · `updated_at`                                                                                                                                                             |
| `families`        | `id` PK · `name` UNIQUE COLLATE NOCASE (1–80 chars) · `description` (≤ 500) · `created_at` · `updated_at`                                                                                                                                                                    |
| `classes`         | `id` PK · `family_id` FK → `families` ON DELETE RESTRICT · `name` UNIQUE COLLATE NOCASE (1–80 chars) · `description` (≤ 500) · timestamps · INDEX (`family_id`)                                                                                                              |
| `expenses`        | `id` PK · `class_id` FK → `classes` ON DELETE RESTRICT · `spent_on` TEXT ISO date · `amount_minor` INTEGER CHECK (> 0 and ≤ 10¹⁵) · `receipt_number` (≤ 64) · `notes` (≤ 1000) · `created_by` FK → `users` · timestamps · INDEX (`spent_on`), INDEX (`class_id`, `spent_on`) |
| `attachments`     | `id` PK · `expense_id` FK → `expenses` ON DELETE CASCADE · `file_name` · `mime_type` · `size_bytes` · `sha256` · `content` BLOB · `created_at`                                                                                                                               |
| `audit_events`    | `id` PK · `user_id` FK · `action` (`CREATE`,`UPDATE`,`DELETE`,`LOGIN`,`EXPORT`,`IMPORT`, …) · `entity` · `entity_id` · `at` · INDEX (`at`)                                                                                                                                   |
| `budgets` (1.1.0) | `id` PK · `family_id` FK ON DELETE CASCADE UNIQUE · `amount_minor` · timestamps                                                                                                                                                                                              |

- The family of an expense is derived through its class, so it cannot disagree.
- `settings.update_check_enabled` is unused: the update check is a switch in `preferences.json`, because it is read before anyone signs in (owner decision, Phase 9). The column stays so no migration rebuilds the table.
- Attachments live **inside the encrypted database** (ADR 0003): they are encrypted for free, the backup is one file, and nothing in `Documents` can leak a receipt.
- Connection pragmas: `foreign_keys = ON`, `journal_mode = DELETE` (no `-wal`/`-shm` side files, safer when `Documents` is synced by OneDrive or iCloud), `busy_timeout`, `secure_delete = ON`.
- Multi-step writes (expense + attachments + audit event) run in one transaction.
- Queries select explicit columns, filter and paginate in SQL (`LIMIT`/`OFFSET` with a total count), and are parameterised by Drizzle. Sort columns come from a Zod enum, never from free text.

### 4.4 Files on disk

```text
Documents/Spendfold/              (production)
├── spendfold.db                  encrypted SQLite (SQLCipher 4 format)
├── keyring.json                 wrapped data keys, no secrets in clear (4.5)
├── preferences.json             language, theme, window bounds, update check (non-sensitive, readable before unlock)
├── logs/spendfold-YYYY-MM-DD.log JSON lines, rotated
├── *.previous                   the database and keyring an import replaced, until the next import (4.10)
└── electron-profile/            Electron's own profile, only when SPENDFOLD_DATA_DIR is set (one instance per data folder)
```

- Each non-production environment has its own data folder (`Documents/Spendfold-local`, `-preview`, `-dev`, `-rc`), app ID (`dev.moliveda.spendfold.local`, `.preview`, `.dev`, `.rc`) and product name (`Spendfold Local`, `Spendfold Preview`, `Spendfold Dev`, `Spendfold RC`), as listed in section 10.1, so a tester can install them beside production without touching real data.
- `SPENDFOLD_DATA_DIR` overrides the folder for development and tests.
- If `Documents` is missing (some Linux setups), the app falls back to `app.getPath("userData")` and shows the path in Settings ("Open data folder").

### 4.5 Encryption, accounts and sessions

- **Data Encryption Key (DEK):** 32 random bytes from `crypto.randomBytes`, created at setup. The database is opened with the raw key (`PRAGMA key = "x'…'"`), using the SQLCipher 4 cipher configuration so the file is also readable with standard SQLCipher tools given the key (verified in the Phase 2 spike).
- **Key wrapping:** for each user, `KEK = Argon2id(password, salt; m = 64 MiB, t = 3, p = 1)`; the DEK is wrapped with AES-256-GCM (`node:crypto`). `keyring.json` stores per user only `{ username, salt, kdfParams, iv, wrappedDek, tag }`. A wrong password fails the GCM tag check; there is no separate password hash to attack.
- **Recovery key:** 128 random bits shown once at setup as grouped Base32 (`XXXX-XXXX-…`), which the admin must confirm by retyping part of it. It wraps the DEK the same way. It resets an admin's password. An admin can generate a new one (the old one stops working). Losing every password and the recovery key means the data cannot be recovered; the wizard says so plainly.
- **Login:** unwrap the DEK → open the database → load the user row → reject if `is_active` is false → if `must_change_password`, force a change (the router answers `PASSWORD_CHANGE_REQUIRED` on every other role-protected channel). Failed attempts add a growing delay (1 s, 2 s, 4 s … capped at 30 s), and an unknown username costs the same Argon2id work as a wrong password.
- **Keyring file and setup (Phase 5, ADR 0002):** each entry's AES-GCM associated data binds it to its user id; database and keyring changes commit together (the keyring is written last inside the transaction). Setup writes `.partial` files and renames the keyring last; a folder with only one of the two files is reported (`SPF-1006`) and never repaired automatically.
- **Users (admin):** creating a user or resetting a password sets a temporary password and `must_change_password`. Changing a password re-wraps the DEK. Deactivating a user removes their keyring entry; reactivating sets a new temporary password. The last active admin cannot be removed or demoted, and admins cannot deactivate or reset themselves. A new recovery key needs the admin's password. Account events are audited with the existing actions, told apart by entity (`user`, `user_password`, `recovery_key`), so no migration was needed (owner decision, Phase 5).
- **Roles** (enforced in the IPC router):

| Capability                                                  | VIEWER | EDITOR | ADMIN |
| ----------------------------------------------------------- | :----: | :----: | :---: |
| Dashboard, lists, reports, print, PDF, CSV                  |   ✓    |   ✓    |   ✓   |
| Create, edit, delete families, classes, expenses            |        |   ✓    |   ✓   |
| Users, recovery key, audit log, currency, export and import |        |        |   ✓   |
| Own password, language, theme                               |   ✓    |   ✓    |   ✓   |

- **Session:** the DEK lives only in main-process memory. Lock (manual, `Ctrl/Cmd+L`, auto-lock, or system sleep and screen lock through `powerMonitor`) closes the database, overwrites the key buffer and sends `session:locked`; the renderer clears the TanStack Query cache and shows the lock screen.

### 4.6 Features and screens (renderer routes)

| Route                   | Screen                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/setup`                | First-run wizard: language → theme → currency → admin account → recovery key (show, confirm) → done                                                                                                                                                                                                                                                                                                          |
| `/lock`                 | Sign in / unlock; "Forgot password" → recovery key flow                                                                                                                                                                                                                                                                                                                                                      |
| `/`                     | Dashboard (F1)                                                                                                                                                                                                                                                                                                                                                                                               |
| `/expenses`             | Table with period selector (this month, last month, this year, last 12 months, custom range), filters (family, class, amount min–max, has attachment, text in receipt number or notes), sortable columns, pagination, summary bar (count, total, average, min, max), "hide from print" per row, print, PDF, CSV. Create and edit in a side sheet with attachment drop zone and in-app image and PDF preview. |
| `/families`, `/classes` | Tables with search, sort, usage count; create, edit, delete (blocked with a clear message when in use)                                                                                                                                                                                                                                                                                                       |
| `/reports`              | Period report grouped by family, class or month, with chart and table; print, PDF, CSV                                                                                                                                                                                                                                                                                                                       |
| `/users`                | Admin: users, roles, activate or deactivate, reset password, new recovery key                                                                                                                                                                                                                                                                                                                                |
| `/audit`                | Admin: audit log with filters                                                                                                                                                                                                                                                                                                                                                                                |
| `/settings`             | Language, theme, currency, report title, auto-lock, update check, data folder, export and import data, change own password                                                                                                                                                                                                                                                                                   |
| `/help/*`               | Help center (4.9)                                                                                                                                                                                                                                                                                                                                                                                            |

Layout: origin-ui sidebar (collapsible), header with breadcrumbs and the command palette, Base UI toasts for results, confirmation dialogs for destructive actions, a guard that asks before leaving a form with unsaved changes (replaces SaGip's "¿Desea salir?" prompts). Minimum window size 1024 × 700; size and position are remembered. Native application menu with the same commands (required on macOS) and translated labels.

### 4.7 Money and dates (`src/shared/`)

- `money.ts`: `toMinor(input, currency, locale)` parses locale-formatted input (`1.234,56` or `1,234.56`) with the currency's fraction digits; `formatMoney(minor, currency, locale)`. The fraction digits are pinned per currency in `src/shared/currencies.ts` and passed to `Intl` explicitly, not read from `Intl` (owner decision, Phase 7: ICU versions disagree, ADR 0004). Sums and averages run on integers (`SUM` in SQL); averages round half-even at display only.
- Supported currencies: the ISO 4217 list from `Intl.supportedValuesOf("currency")`, with common ones (USD, EUR, GBP, JPY, CAD, AUD, CHF, MXN, BRL, ARS, CLP, COP) first.
- `dates.ts`: ISO storage, display with `Intl.DateTimeFormat` using the OS regional locale (`app.getSystemLocale()` from main), first day of the week from the same locale in the date picker.

### 4.8 Printing, PDF and exports

- Reports render in a dedicated, hidden, sandboxed `print` window (`src/renderer/print.html`, same `webPreferences` and CSP, its own preload `src/preload/print.ts`) that receives a validated report model over IPC. The page sends only its filters (`print:expenses`, `print:report`); main reads the rows and totals itself and formats every text in the app's language and the OS regional format, so the print page only lays it out (`printout:getModel`) and says when it is ready (`printout:rendered`). Layout: report title from Settings, period and filters, generation date, table (header repeated on every page), summary footer (count, total, min, max, average), page numbers as `n / N` through CSS `@page` margin boxes, which Chromium prints in both the system dialog and `printToPDF` (Phase 8 spike); A4 or Letter from the regional format (`src/shared/paper.ts`, the CLDR Letter regions); portrait or landscape chosen by the user in a dialog (landscape first for Expenses, portrait for reports). Tables only: charts stay on screen. One printout at a time (`SPF-4007`), at most 5,000 rows (`SPF-2009`, use CSV instead), and locking cancels it.
- **Print:** `webContents.print({ silent: false })` (system dialog). **PDF:** `webContents.printToPDF` → native save dialog → written by main.
- Rows marked "hide from print" are left out of that printout and its totals (the footer says "N rows hidden").
- **CSV:** RFC 4180, UTF-8 with BOM (Excel-friendly), formula-injection guard (cells starting with `= + - @` are prefixed with `'`).
- **Excel (1.1.0):** `exceljs` with typed number and date cells.

### 4.9 Internationalisation and help

- `locales/{en,es,fr,pt}/{common,app,errors,help}.json`, shared by main (menus, dialogs, reports) and renderer. ICU-style plurals; dates, numbers and currency through `Intl`, never hand-formatted.
- Spanish, French and Portuguese are owner-reviewed, tracked in `locales/REVIEW.md` like `moliveda_web`'s `messages/REVIEW.md`. A test fails when a key is missing in any locale.
- Help center (`/help`, Help → Spendfold Help, `F1` or `Cmd+?`): Getting started, Families and classes, Expenses and attachments, Reports and printing (with the dashboard), Users and roles, Security and recovery key, Backup, Settings and the data folder, Keyboard shortcuts (from `src/shared/shortcuts.ts`, the list the native menu uses), **Error codes** (cause and action for each), About (version, author, AGPL notice, third-party notices built from `package-lock.json` on every build). Articles are Markdown per locale in `locales/<lang>/help/*.md`, rendered with `react-markdown` **without raw HTML or images**, and linking only to other help pages (`help:`) and the repository; topics and articles are searchable. Error messages show "SPF-xxxx · What does this mean?" linking to the code's entry. The same help, without About, opens before sign-in at `/guide` from the lock, recovery, setup and password screens; it reads nothing from the data.
- Error codes: every `AppError` has a stable code (`SPF-1xxx` storage, `SPF-2xxx` validation, `SPF-3xxx` auth, `SPF-4xxx` files, `SPF-5xxx` backup, `SPF-9xxx` unexpected) with a translated message and a help entry. This replaces SaGip's codes 1–11.

### 4.10 Backup (manual export and import)

- **Format** (ADR 0010): `Spendfold-backup-YYYY-MM-DD.spendfold`, a zip of three **stored** entries without ZIP64, so smaller than 4 GiB (`SPF-5004`): `manifest.json` (format version, app version, created at, the database's migration tags, size and SHA-256 of each data entry), `spendfold.db` (the encrypted copy written by `VACUUM INTO` on the keyed connection: the Phase 2 spike found that SQLite's online backup API refuses an encrypted source, ADR 0003) and `keyring.json`. A small writer of ours puts each entry's CRC and sizes in its local header; `fflate`'s streaming reader reads it. (fflate's own streaming writer leaves the sizes out, and its reader then scans the data for a signature that random encrypted bytes can hold.)
- **Export** (admin, Settings → Backup): the native save dialog, then the copy and the keyring taken together, the zip written to `<file>.partial`, flushed and renamed; an indeterminate status, without cancel; an `EXPORT` audit event on `backup` once the file is written.
- **Import** (admin, Settings → Backup): the native open dialog; the file is streamed into `<data folder>/.import/<token>/`, refusing unknown, repeated, compressed or oversized entries (`SPF-5001`), checked against the manifest (`SPF-5002`) and against the app's migrations (a newer schema is `SPF-5003`; an older one is migrated). The dialog shows the backup's date, version and size and asks for the username and password of an **active administrator in the backup** (`SPF-5008`), through the login delay. The staged copy is migrated, `PRAGMA integrity_check` reads every page, and the `IMPORT` event is written into it. Then the session closes and the files are swapped by renames behind `import-journal.json`: live files become `*.previous`, staged files become live, and deleting the journal commits. A failure restores the previous files and signs the same account back in (`SPF-5005`); a start-up that finds the journal rolls back first. After an import the app locks and asks for an account from the backup. One generation of `*.previous` files stays until the next import. Staged backups are single use and forgotten when the dialog closes or the session locks (`SPF-5007`); one backup task runs at a time (`SPF-5006`).

### 4.11 Logging and diagnostics

- Winston in main: JSON lines, `defaultMeta: { service: "spendfold", version, env }`, `winston-daily-rotate-file` (14 days, 10 MB per file), level `info` (`debug` only in development).
- Renderer logs go through a contract channel (`log:write`), validated and rate-limited.
- Every IPC call logs channel, correlation id, duration and outcome code. **Never logged:** passwords, keys, recovery keys, amounts, notes, file contents, usernames other than the id.
- `uncaughtException`, `unhandledRejection`, `render-process-gone` and `child-process-gone` are logged; the user sees a recovery screen. Electron's `crashReporter` is not started (nothing uploaded).
- Help → "Open logs folder" lets the user attach logs to a GitHub issue by choice.

### 4.12 Updates

- `electron-updater` with the GitHub provider. Windows NSIS and Linux AppImage: download in the background, install on quit after the user agrees. macOS and `.deb`: `autoDownload = false`; show the new version with a link to the release page (D25).
- Pre-release builds (`-rc.N`) set `allowPrerelease = true` so testers follow the staging channel; production builds only see stable releases.
- Development and preview builds never check for updates.

### 4.13 Accessibility and UX quality

- WCAG 2.2 AA: keyboard reachable everything, visible focus, labelled controls, `aria-live` status for saves and errors, no color-only meaning (amount changes show an arrow and text), contrast checked by `@axe-core/playwright` on every screen in both themes.
- Respects `prefers-reduced-motion`, OS high-contrast and font scaling (rem units).
- Empty, loading, error and success states for every data screen.

---

## 5. Folder structure

```text
spendfold_desktop/
├── .claude/
│   ├── settings.json                # deny and ask lists, attribution off (from moliveda_web, adapted)
│   ├── hooks/block-lint-suppressions.sh  # PreToolUse hook for the no-suppression rule
│   └── skills/                      # verify, add-locale-string, release
├── .github/
│   ├── workflows/                   # ci, build-artifacts, release-rc, release, codeql, scorecard, scheduled
│   ├── CODEOWNERS · dependabot.yml · PULL_REQUEST_TEMPLATE.md · release.yml
├── .husky/                          # pre-commit, commit-msg, pre-push (from moliveda_web)
├── build/                           # electron-builder resources: icons, entitlements.mac.plist, installer.nsh
├── docker/                          # e2e image helpers (Xvfb)
├── docs/
│   ├── adr/                         # 0000-template … (section 6)
│   ├── runbooks/                    # release, rollback, install-unsigned-builds, recovery
│   └── security/                    # the security review of each major release
├── drizzle/                         # generated SQL migrations (committed)
├── e2e/                             # Playwright specs, fixtures (launch app with temp data dir)
├── locales/{en,es,fr,pt}/           # common, app, errors, help (+ help/*.md)
├── scripts/                         # check-locales.ts, seed.ts (D34), package.ts, smoke-packaged.ts, check-no-seed.ts, ci-profile.ts, release-assets.ts; logic in lib/
├── src/
│   ├── main/
│   │   ├── index.ts                 # bootstrap only
│   │   ├── app/                     # lifecycle, window, menu, protocol, security, single-instance
│   │   ├── ipc/                     # router, sender guard, result envelope
│   │   ├── db/                      # client (open with key), schema, migrate
│   │   ├── crypto/                  # kdf, keyring, recovery-key
│   │   ├── session/                 # session store, auto-lock, power events
│   │   ├── features/                # one folder per domain: service.ts, repository.ts, handlers.ts, *.test.ts
│   │   │   ├── auth/ users/ families/ classes/ expenses/ attachments/
│   │   │   ├── dashboard/ reports/ settings/ backup/ audit/
│   │   ├── print/                   # print window, PDF
│   │   ├── updater/
│   │   ├── i18n/
│   │   ├── dev/seed/                # development seed dataset and builders (D34, section 8.1); not imported by the app
│   │   └── lib/                     # logger, paths, errors, clock
│   ├── preload/
│   │   ├── index.ts                 # contextBridge API built from the contract
│   │   └── print.ts                 # the print window's API (printout:* only)
│   ├── shared/                      # no Node or DOM imports
│   │   ├── ipc/contract.ts
│   │   ├── schemas/                 # Zod: family, class, expense, user, settings, report, backup
│   │   ├── money.ts · dates.ts · errors.ts · roles.ts · currencies.ts
│   └── renderer/
│       ├── index.html · print.html
│       └── src/
│           ├── app/                 # router, providers (query, i18n, theme), error boundary
│           ├── components/ui/       # origin-ui components (copied)
│           ├── components/layout/   # sidebar, header, command palette, page shell
│           ├── features/            # setup, lock, dashboard, expenses, families, classes, reports, users, audit, settings, help
│           │   └── <feature>/       # pages, components, hooks (queries), zod.ts (form schemas from shared)
│           ├── stores/              # Zustand: ui, session, print selection
│           ├── lib/                 # ipc client, query client, format helpers
│           ├── i18n/
│           └── styles/globals.css   # origin-ui tokens (Tailwind 4 CSS config)
├── AGENTS.md · CLAUDE.md → AGENTS.md · DESIGN.md · MASTERPLAN.md · README.md
├── LICENSE · LICENSES/ · REUSE.toml · THIRD_PARTY_NOTICES.md · SECURITY.md
├── .vscode/ · .zed/                 # shared editor settings (format on save with the project's Prettier)
├── .env.example · .editorconfig · .gitignore · .markdownlint.json · .npmrc · .nvmrc · .prettierrc.json · .prettierignore
├── docker-compose.yaml · Dockerfile
├── electron.vite.config.ts · electron-builder.yml · drizzle.config.ts
├── eslint.config.mts · playwright.config.ts · vitest.config.ts · stryker.config.json
├── aliases.config.ts                # renderer import aliases (@/, @shared/) for Vite, Vitest and ESLint
└── tsconfig.json · tsconfig.node.json · tsconfig.web.json
```

Import boundaries (enforced by `eslint-plugin-boundaries`): `renderer` → `shared` only; `preload` → `shared` and `electron`; `main` → `shared`; `shared` imports nothing from the other three. Inside `main`, `handlers` → `service` → `repository` → `db`; services never import Electron (testable in plain Node).

---

## 6. Conventions and ADRs

- Charter rules apply: SOLID, Repository pattern (repositories), Factory (`createApp`, `createDb`), dependency injection by constructor parameters (clock, logger, db), named exports, `interface` names with the `I` prefix, `PascalCase` types, `UPPER_SNAKE_CASE` exported constants, explicit return types on exported functions, no `any`, no non-null assertions, files under ~500 lines, JSDoc/TSDoc on public APIs.
- Prettier with the charter's `.prettierrc.json` plus `prettier-plugin-tailwindcss`; ESLint zero warnings; no lint-suppression comments (`AGENTS.md` rule, from `moliveda_web`).
- No user-facing literals in JSX (all through i18next), like `moliveda_web`.
- `DESIGN.md` is a verbatim copy of origin-ui's `design-spec.md`; only its tokens, fonts and components are used.

Initial ADRs (`docs/adr/`):

| ADR  | Title                                                                    |
| ---- | ------------------------------------------------------------------------ |
| 0001 | Drizzle ORM instead of Prisma (SQLCipher connection, runtime migrations) |
| 0002 | SQLCipher with Argon2id key wrapping and a recovery key                  |
| 0003 | Attachments stored as BLOBs inside the encrypted database                |
| 0004 | Money as integer minor units with one app-wide currency                  |
| 0005 | `app://` custom protocol, strict CSP and Electron Fuses                  |
| 0006 | Typed IPC contract with result envelopes                                 |
| 0007 | Unsigned distribution through GitHub Releases and Actions artifacts      |
| 0008 | Docker for checks only; native packaging on per-OS runners               |
| 0009 | TypeScript version choice (6.x or 7.x)                                   |

---

## 7. Testing strategy

Pyramid from the charter. **100% statements, branches, functions and lines** (Vitest thresholds, as in `moliveda_web`), with file-level exclusions listed and justified in `vitest.config.ts` (Electron bootstrap glue that only end-to-end tests can reach: `src/main/index.ts`, `app/window.ts`, `print/print-window.ts`; the updater's policy and controller in `updater/` are fully tested, and its Electron wiring lives in `index.ts`).

| Level          | Scope                                                                                                                                                                                                                                                                                                                                      | Tooling                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Unit           | `shared/` (money parsing per locale and currency, dates, schemas, error mapping), services with injected fakes, IPC router guards with fake events, stores                                                                                                                                                                                 | Vitest                                                                                                                                  |
| Integration    | Repositories and services against a **real encrypted SQLite file** in a temp dir with migrations applied; keyring and recovery flows with real Argon2id (test-only lower cost params); backup export → import round trip; CSV output                                                                                                       | Vitest (Node, in Docker)                                                                                                                |
| Component      | Renderer screens with Testing Library; IPC mocked at the `window.spendfold` boundary; loading, empty, error and success states; forms and validation messages in all locales                                                                                                                                                               | Vitest + jsdom                                                                                                                          |
| End-to-end     | Packaged-like app via Playwright `_electron.launch` with `SPENDFOLD_DATA_DIR` per test: setup wizard, lock and unlock, auto-lock, recovery key, roles, CRUD, filters and pagination, attachments, print to PDF, CSV, export and import, language and theme switch, axe checks per screen                                                   | Playwright (Linux in Docker with Xvfb; Windows on CI runners; macOS locally on the owner's Mac, plus an advisory CI run on pushes, D35) |
| Visual         | Key screens in light and dark, 2 locales (Linux only, like `moliveda_web`)                                                                                                                                                                                                                                                                 | Playwright snapshots                                                                                                                    |
| Packaged smoke | On each OS, the unpacked packaged app: Fuses read back and compared with `electron-builder.yml`, launched on a temporary data folder until its log shows the native modules and the window loaded, asked to quit (SIGTERM, or `taskkill` on Windows), clean exit required; no Playwright, because the Fuses block its inspector (ADR 0007) | `scripts/smoke-packaged.ts` in CI                                                                                                       |
| Mutation       | `src/shared/` and `src/main/features/`                                                                                                                                                                                                                                                                                                     | Stryker (weekly, `scheduled.yml`)                                                                                                       |

Native-module note: tests run under Node, the app under Electron. The native modules chosen so far (`better-sqlite3-multiple-ciphers`, `@node-rs/argon2`) ship prebuilt Node-API binaries, which are ABI-stable, so one binary loads in both and no rebuild is needed (Phase 2 spike, ADR 0001). The Docker `dev` service still keeps its own Linux `node_modules` volume, and the host's is never copied into a container. A future module without Node-API prebuilds would need a per-runtime rebuild (`electron-builder install-app-deps`).

---

## 8. Docker and local development

- `Dockerfile` (single, multi-stage): `base` (Node 26 slim + build tools for native modules) → `deps` → `dev` (lint, typecheck, unit, integration, coverage) → `e2e` (adds Xvfb and Electron system libraries). No runtime image: the product is not a server.
- `docker-compose.yaml` (local only): service `dev` with a bind mount and a named `node_modules` volume; profile `e2e` for Linux end-to-end tests.
- **Host-only exceptions** (`AGENTS.md`): `npm run dev` (opens the Electron window), `npm run package*`, end-to-end tests on Windows and macOS, and Git hooks.
- README gets the charter's **Docker Operations** section, adapted (no staging or production compose overrides; those environments are installers).

### 8.1 Development seed (D34)

A seed must create the data key, `keyring.json` and the encrypted database together (section 4.5), so it is a script, not a SQL or JSON dump. It fills a data folder with realistic data so every screen, role and edge case can be tried by hand during local development.

**Scope.** One dataset, the `large` profile. It is a development tool only: end-to-end and visual tests do not use it (they go through the setup wizard or build their own data), it is not a backup format, and no installer contains it.

#### Command and configuration

- **npm script:** `npm run db:seed`, run in the `dev` container (Mandatory Rule 2). The script runs Node with `--env-file-if-exists=.env` ([Node.js CLI](https://nodejs.org/docs/latest-v26.x/api/cli.html#--env-file-if-existsfile)) so the local `.env` is read when present, and Node's type stripping runs the TypeScript entry point (O4).
- **Host fallback (no Docker):** the host runs the same entry point with `ELECTRON_RUN_AS_NODE=1` and the development Electron binary (its Fuses are not flipped; packaged builds turn `RunAsNode` off): `ELECTRON_RUN_AS_NODE=1 npx electron --env-file-if-exists=.env scripts/seed.ts`. Confirmed in Phase 2 on macOS arm64 (Electron 45.7.0, Node.js 24.23.0), including a database written in the container and opened on the host.
- **Options**, parsed with `node:util` `parseArgs` (no dependency) and validated with Zod; an unknown option or invalid value stops the script:
  - `--reset`: rebuild a folder that the seed created before (see guards).
  - `--currency <ISO 4217>`: default `USD`; validated against `src/shared/currencies.ts`. `JPY` exercises zero-decimal currencies.
  - `--anchor <YYYY-MM-DD>`: the "today" of the dataset; default the current date. No expense is dated after it.
- **Environment:** `SPENDFOLD_DATA_DIR` (required, absolute path) and `SPENDFOLD_SEED_PASSWORD` (required; it must pass the shared password schema from `src/shared/schemas/`, see O5). `.env.example` lists both names without values.
- **Output:** a summary on standard output: folder, anchor, currency, row counts per table, seeded usernames and duration. It **never** prints the password, the recovery key or the data key. A failure prints its `SPF-` error code and exits with a non-zero status.

#### Safety guards

- The target is only `SPENDFOLD_DATA_DIR`, resolved to its real path. The script refuses the production and environment folders (`Documents/Spendfold`, `Documents/Spendfold-*`) and the `userData` fallback folder (section 4.4), including any path inside them.
- An empty or missing folder is seeded. A non-empty folder is refused (when its `seed-manifest.json` has an older `seedVersion` than the current dataset, the message names both versions and the rebuild command `npm run db:seed -- --reset`; the `--` passes the option past npm), unless `--reset` is passed **and** the folder contains `seed-manifest.json`, so `--reset` can never wipe a folder the seed did not create. `--reset` deletes only the files the app and the seed create: `spendfold.db`, `keyring.json`, `preferences.json`, `seed-manifest.json`, `logs/`, `electron-profile/` and what a backup import leaves (`*.previous`, `.import/`, `import-journal.json`) (sections 4.4 and 4.10), and refuses a folder holding anything else. It deletes them only after the new folder is fully built.
- The seed is built in a temporary sibling folder and renamed into place only after it finishes, so a failed or interrupted run leaves no half-seeded folder.
- The script opens the database with `busy_timeout = 0` and stops with a clear error when the database is locked: close the app before seeding.
- The recommended folder is `.local-data/` in the repository (gitignored); the host then runs `SPENDFOLD_DATA_DIR="$PWD/.local-data" npm run dev`.

#### What it writes

The seeded folder must be indistinguishable from one created by the setup wizard, so the app opens it at `/lock` (not `/setup`):

- The **setup service** (Phase 5), the same one the wizard calls, creates the data key, `keyring.json`, the database with every migration applied, the first admin, the recovery key and the settings row. The recovery key is generated but never printed or stored; an admin can issue a new one from `/users` to test the recovery flow.
- `preferences.json` with the defaults (language `en`, theme `system`).
- `seed-manifest.json`: `{ seedVersion, anchor, currency, createdAt, counts }`. It holds no secrets, and the app ignores it.
- Logs go to the folder's `logs/` through the app's Winston logger, with the same never-log rules (section 4.11).

#### Dataset (`large` profile)

Sample data is fixed English text with some accented names. It is data, not UI, so it is not translated; the seed's console output is developer-only English, like `scripts/check-locales.ts`.

| Area        | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Users       | `admin` (ADMIN, created by the setup service), `editor` (EDITOR), `viewer` (VIEWER), `newhire` (EDITOR, `must_change_password`) and `former` (VIEWER, inactive, so no keyring entry). Every keyring entry uses `SPENDFOLD_SEED_PASSWORD`.                                                                                                                                                                                                                    |
| Settings    | The `--currency`, report title "Spendfold sample data", auto-lock 15 minutes, update check on (local builds never check, section 4.12).                                                                                                                                                                                                                                                                                                                      |
| Families    | About 8, including one unused (deletable), one with a maximum-length name (80 characters) and description (500 characters), and accented names such as "Educación".                                                                                                                                                                                                                                                                                          |
| Classes     | About 30 across the families, including one unused (deletable) and one maximum-length name.                                                                                                                                                                                                                                                                                                                                                                  |
| Expenses    | About 50,000 from the first day of the month 23 months before the anchor up to the anchor date (24 calendar months). Monthly fixed costs plus weighted random ones; amounts typical per class. Includes 1 minor unit and the maximum (10¹⁵), expenses on the anchor date and on the first and last day of months, notes empty, short and at the 1,000-character limit, and receipt numbers on about 60%. `created_by` is spread across `admin` and `editor`. |
| Attachments | About 40 expenses with 1–5 attachments, one with exactly 5. PNG, JPEG, WebP and PDF files generated in code (no binary files committed), each with a valid file signature and under 10 MB, so they pass the same checks as user uploads.                                                                                                                                                                                                                     |
| Audit log   | The service writes (users, families, classes, settings, expenses with attachments) produce normal audit events. The bulk expense rows produce none, which the seed documents.                                                                                                                                                                                                                                                                                |

"Hide from print" (D30) is not seeded: it is a per-printout selection held in the renderer, not stored data.

#### Writes, determinism and performance

- Reference data and expenses with attachments go through the feature **services**, acting as the seeded `admin`, so uniqueness (D11), minor units (D12), transactions and audit events (F5) are respected. The bulk of the expenses goes through the expenses **repository** with one prepared statement inside one transaction.
- A small in-house pseudo-random generator (`random.ts`, fixed seed, no dependency) and an injected clock based on the anchor. `Math.random` and the system clock are not used. The same options and anchor always produce identical domain rows: names, amounts, dates, notes and attachment bytes.
- Cryptographic material (data key, salts, IVs, recovery key) always comes from `crypto.randomBytes` and is never deterministic.
- Target: the seed finishes in under 2 minutes in the `dev` container. Measured in Phase 7 (2026-12-15, Docker on macOS arm64): 50,082 expenses and 101 attachments in about 0.8 seconds. On that folder an Expenses list call (page and totals) takes 3 ms for a month and about 28 ms for all 24 months.

#### Code layout and rules

- `src/main/dev/seed/`: `options.ts` (argument and environment parsing), `guards.ts`, `random.ts`, `dataset/` (users, catalog, expenses, attachments) and `run-seed.ts`, which exports the factory `runSeed(options, deps)`. Its clock, logger and file-system paths are injected.
- `scripts/seed.ts` holds no logic: it reads `process.argv` and `process.env`, calls `runSeed` and sets the exit code. It sits outside the coverage scope (`src/`).
- Import boundaries: a new `seed` element may import `main` services, repositories, `db`, `crypto`, `lib` and `shared`; **nothing imports `seed`**. `eslint-plugin-boundaries` enforces both rules. Services never import Electron, so the seed runs in plain Node.
- The build must not contain the seed: `src/main/dev/` is not reachable from `src/main/index.ts`, and a CI check fails if the electron-vite output or a packaged ASAR contains seed code.

#### Tests

Integration tests run against a real encrypted SQLite file in a temporary folder, with the test-only Argon2id parameters and a small internal `scale` (not a CLI option), under the 100% coverage gate:

- every guard refusal;
- `--reset` with and without a manifest;
- cleanup of the temporary folder after a failure;
- the same anchor gives the same domain-row hash;
- counts and edge-case rows exist;
- the folder unlocks with `SPENDFOLD_SEED_PASSWORD` through the auth service, `former` cannot sign in, and `newhire` is forced to change the password;
- `--currency JPY` stores whole-unit amounts;
- the output never contains the password or recovery key.

#### Dependencies

None: O4 settled on Node's type stripping.

---

## 9. Git, branching, versioning

- Repository `spendfold_desktop`, created by the owner (O2). Initial `main`: `README.md`, `LICENSE` (AGPL-3.0-only, verbatim) and the files needed to start; `develop` created from it.
- **GitFlow** as in `moliveda_web`: `main`, `develop`, `feature/*`, `release/x.y.z`, `hotfix/*`.
- Rulesets on `main` and `develop`: PR required, single required check `CI passed`, conversation resolution, no force push, no deletion, **signed commits required**.
- **Gitmoji** commit messages enforced by `.husky/commit-msg`; `pre-commit` (signing check, secret-file block, gitleaks, lint-staged, typecheck); `pre-push` (related tests). Never bypassed.
- `AGENTS.md` Mandatory Rules copied from `moliveda_web` and adapted: human approval per commit, push and PR; no AI attribution in commits or PRs; checks in Docker Compose; never read secrets; ask before guessing; no lint suppressions. Removed: Stitch design rule (D18) and cloud deploy rules (no cloud).
- Semantic Versioning. Development starts at `0.1.0`; the first public release is `1.0.0`. The version is bumped on the release branch. Tags are created **only** by the release workflows.

---

## 10. Environments and delivery

### 10.1 Environment matrix

| Environment | Git source        | Build version        | App ID / data folder                                             | Delivery                                                  | Updates        |
| ----------- | ----------------- | -------------------- | ---------------------------------------------------------------- | --------------------------------------------------------- | -------------- |
| local       | any               | from `package.json`  | `.local` / `Documents/Spendfold-local` (or `SPENDFOLD_DATA_DIR`) | `npm run dev`, or `npm run package` for a local installer | off            |
| preview     | PR into `develop` | `X.Y.Z-pr.<n>.<run>` | `.preview` / `Documents/Spendfold-preview`                       | Actions artifacts (14 days), link posted on the PR        | off            |
| development | `develop`         | `X.Y.Z-dev.<run>`    | `.dev` / `Documents/Spendfold-dev`                               | Actions artifacts (30 days)                               | off            |
| staging     | `release/x.y.z`   | `X.Y.Z-rc.<n>`       | `.rc` / `Documents/Spendfold-rc`                                 | GitHub **pre-release** `vX.Y.Z-rc.<n>`                    | rc channel     |
| production  | `main`            | `X.Y.Z`              | `dev.moliveda.spendfold` / `Documents/Spendfold`                 | GitHub **release** `vX.Y.Z`                               | stable channel |

Artifacts per build: Windows NSIS `.exe` (x64; arm64 when the runner supports it), macOS `.dmg` and `.zip` (x64 and arm64, ad-hoc signed), Linux `.AppImage` and `.deb` (x64), plus `latest*.yml` update metadata and SHA-256 checksums.

### 10.2 Workflows (GitHub Actions)

All workflows: `permissions: contents: read` at the top, widened per job; `timeout-minutes`; actions pinned to commit SHAs; `HUSKY: "0"`; superseded runs cancelled except on `main`.

| Workflow                      | Trigger                                                                          | Jobs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`                      | push to `main`, `develop`, `release/**`, `hotfix/**`; PRs into `main`, `develop` | `quality` (format, lint, locale check, typecheck, coverage gate, build) · `audit` (`npm audit --omit=dev --audit-level=high`, gitleaks, actionlint, REUSE, dependency review) · `e2e` (linux and windows gate the merge; macos is advisory, on pushes only, D35) · `profile` (environment and version, `scripts/ci-profile.ts`) · `package` (linux and windows gate the merge; macOS arm64 and x64 advisory: `electron-builder --publish never`, seed check, packaged smoke, upload `installers-<target>`; built **once** per run and delivered by the workflows below) · `CI passed` aggregator · calls below |
| `build-artifacts.yml`         | reusable; from `ci.yml` on PRs (preview) and `develop` (development)             | after `CI passed`: points at the run's `installers-*` artifacts (job summary) and posts or updates one comment with the download link on same-repository PRs; nothing is rebuilt                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `release-rc.yml`              | reusable; from `ci.yml` on `release/**`                                          | after `CI passed` and both macOS packaging jobs: fails if the tag exists, checks all four targets' installers and metadata, merges the macOS metadata, writes `SHA256SUMS.txt`, creates the pre-release `vX.Y.Z-rc.<n>` as a draft and publishes it; never cancelled                                                                                                                                                                                                                                                                                                                                           |
| `release.yml`                 | reusable; from `ci.yml` on `main`                                                | same as `release-rc.yml`, and fails unless the version is `MAJOR.MINOR.PATCH`; creates `vX.Y.Z` with `--generate-notes` and marks it latest                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `codeql.yml`, `scorecard.yml` | as in `moliveda_web`                                                             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `scheduled.yml`               | weekly on `main`                                                                 | full `npm audit` (report), Stryker mutation tests, Electron security-release check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Publishing uses the workflow's `GITHUB_TOKEN` (`contents: write` only in the release jobs). The app needs **no runtime secrets**.

### 10.3 Environment variables

| Name                                                     | Where                 | Purpose                                                         |
| -------------------------------------------------------- | --------------------- | --------------------------------------------------------------- |
| `APP_ENV`                                                | build time            | `local`, `preview`, `development`, `staging`, `production`      |
| `LOG_LEVEL`                                              | development and tests | Winston level override                                          |
| `SPENDFOLD_DATA_DIR`                                     | development and tests | data folder override                                            |
| `SPENDFOLD_SEED_PASSWORD`                                | development only      | password for every seeded account (section 8.1)                 |
| `GH_TOKEN`                                               | CI only               | `gh release` in the release jobs (set from `GITHUB_TOKEN`)      |
| `BUILD_RUN_NUMBER`, `BUILD_PR_NUMBER`, `BUILD_RC_NUMBER` | CI only               | the numbers in a stamped version, from `ci.yml`'s `profile` job |

`.env` is for local development only; `.env.example` lists names without values.

### 10.4 Releasing and rollback

- Release: `release/x.y.z` from `develop` → bump version → rc builds for testing → merge into `main` → `release.yml` publishes `vX.Y.Z` → merge back into `develop`.
- Rollback: mark the bad release as pre-release (updaters stop offering it) and publish `X.Y.Z+1` with the fix; a database migration is never rolled back in place (backups and forward-only migrations). Runbook in `docs/runbooks/rollback.md`.
- Unsigned installs: `docs/runbooks/install-unsigned-builds.md` and the README explain SmartScreen ("More info → Run anyway") and macOS Gatekeeper (Privacy & Security → "Open Anyway"; `xattr -dr com.apple.quarantine` if macOS reports the app as damaged).

---

## 11. Licensing

- Code: **AGPL-3.0-only** (`LICENSE` verbatim), SPDX headers checked by REUSE (`REUSE.toml`, `LICENSES/`).
- Dependencies must be AGPL-compatible (MIT, BSD, Apache-2.0, ISC, MPL-2.0, …); dependency review enforces the allow-list. `THIRD_PARTY_NOTICES.md` and the About screen list them.
- origin-ui components are MIT (owner's own project); attribution kept.
- Branding (name and icon) is the owner's; noted in `REUSE.toml` like `moliveda_web`'s reserved content.

---

## 12. Roadmap

Each phase ends with a pull request into `develop` that passes CI. Estimates are intentionally omitted. Tick a box only when the work is merged and verified.

### Phase 0: Repository bootstrap

- [x] Resolve O2 (owner creates the GitHub repository, `main`, `develop`).
- [x] `README.md` (charter sections), `LICENSE`, `THIRD_PARTY_NOTICES.md`, `SECURITY.md`, `AGENTS.md` (adapted from `moliveda_web`), `CLAUDE.md` symlink, `.claude/settings.json`, `.claude/hooks/block-lint-suppressions.sh`, `DESIGN.md`.
- [x] `.gitignore`, `.env.example`, `.editorconfig`, `.npmrc`, `.nvmrc`, `REUSE.toml`, `LICENSES/`, `.github/` metadata files, shared editor settings (`.vscode/`, `.zed/`, `.markdownlint.json`).

Done when: the repository is public, protected, licensed, and `reuse lint` passes.

### Phase 1: Scaffold and quality tooling

- [x] electron-vite project (main, preload, renderer), TypeScript strict, Tailwind 4, React Router; ADR 0009.
- [x] Minimal `app://` protocol (moved from Phase 2 by the owner): `protocol.handle` serving only the renderer build folder, with the path-traversal guard and the section 4.1 CSP on every response. The development server URL is honoured only in an unpackaged app.
- [x] ESLint (zero warnings, type-checked, boundaries, no JSX literals), Prettier, Husky, lint-staged, gitleaks, `npm run verify`.
- [x] Vitest with the 100% gate; Playwright `_electron` launching a blank window.
- [x] Dockerfile and `docker-compose.yaml` (`dev`, `e2e` profile); ADR 0008.
- [x] `ci.yml` with `quality`, `audit`, `e2e` (3 OS), `CI passed`.

Done when: a blank secure window opens on all three OS in CI and `npm run verify` passes in Docker.

### Phase 2: Platform core and technical spike

- [x] Navigation and permission locks, single-instance lock, window state (the `app://` protocol and the CSP are done in Phase 1). Decide whether the development server gets its own CSP.
- [x] IPC contract, router (sender, Zod, roles, envelope), preload API, renderer client.
- [x] Winston logger, paths (`Documents/Spendfold[-env]`), error codes, i18next in main and renderer with the 4 locales and the missing-key check.
- [x] **Spike:** `better-sqlite3-multiple-ciphers` + Drizzle + runtime migrations on all 3 OS and both macOS architectures; confirm SQLCipher 4 format, encrypted backup copy, and `@node-rs/argon2` packaging; confirm origin-ui (Base UI), Recharts and `sonner` render under the strict CSP (`style-src 'self'`, no `eval`). Record results in ADRs 0001–0003 (and 0005 for the CSP).
- [x] Project skills in `.claude/skills/` (adapted from `moliveda_web`): `verify`, `add-locale-string`, `release`.
- [x] Seed skeleton (section 8.1): resolve O4; `scripts/seed.ts`, `npm run db:seed` with `--env-file-if-exists=.env`, option parsing, folder guards, temporary-folder build and rename, `seed-manifest.json`, `--reset`, `--anchor`, the pseudo-random generator, the `seed` boundary element. The spike confirms that a database written in the container opens on the host and that the `ELECTRON_RUN_AS_NODE` host fallback loads the native modules.

### Phase 3: Packaging and delivery

- [x] `electron-builder.yml` (NSIS assisted with install-mode page, dmg and zip x64 and arm64, AppImage, deb), icons, Fuses, ASAR integrity, `asarUnpack` for native modules.
- [x] `build-artifacts.yml`, `release-rc.yml`, `release.yml`, packaged smoke test; resolve O3.
- [x] Updater (Windows and Linux auto, macOS and deb notify-only) and the unsigned-install runbook.
- [x] CI check that the electron-vite output and packaged ASAR contain no seed code (section 8.1).
- [x] Resolve how the packaged smoke test and any packaged end-to-end test reach the app once the `EnableNodeCliInspectArguments` Fuse is off: Playwright's `_electron.launch` needs `--inspect` (section 13). Never weaken the Fuse to make tests pass.

Done when: a PR produces downloadable installers for the three OS and a test `release/0.1.0` produces a pre-release. The `release/0.1.0` check is deferred until the Phase 3 pull request is merged (owner decision, 2026-12-12): it is the one exception to one branch per phase (`AGENTS.md`).

### Phase 4: Design system and shell

- [x] Copy origin-ui components and tokens; adapt away from Next.js (theme provider synced with `nativeTheme`, no `next/*` imports); bundled fonts.
- [x] Layout: sidebar, header, breadcrumbs, command palette, toasts, unsaved-changes guard, error boundary, native menu.
- [x] Theme and language switching; visual snapshots.

Owner decisions (2026-12-14): Base UI's Toast instead of `sonner`; only the components the shell uses are copied, later phases copy theirs; the sidebar, palette and native "Go" menu list only built screens (`src/shared/navigation.ts`); `preferences:get` and `preferences:update` are `PUBLIC`; the renderer imports through the aliases `@/` (`src/renderer/src`) and `@shared/` (`src/shared`), while main, preload and shared keep relative imports because scripts run them under Node (O4). The command palette is built on Base UI because `cmdk` needs `@radix-ui/*` (ADR 0005). Visual snapshots are taken in the Linux e2e container only.

### Phase 5: Security, accounts and sessions

- [x] Keyring (Argon2id + AES-256-GCM), DEK lifecycle, recovery key.
- [x] Setup wizard, lock and sign-in, forced password change, login delay, auto-lock and power events.
- [x] Users and roles screens, audit events, role checks in the router.
- [x] Seed: resolve O5; run the setup service (data key, keyring, migrations, first admin, recovery key, settings) and seed the other users from `SPENDFOLD_SEED_PASSWORD`, including the inactive and must-change users (section 8.1).

Owner decisions (2026-12-14): the password policy above (O5); auto-lock counts inactivity in Spendfold only (`session:touch`); audit events reuse the existing actions with entities, and the `/audit` screen moves to Phase 9; the wizard, lock and recovery screens are one centered card, the Users screen a table with dialogs; the recovery key is shown with Copy and an "I have stored it" box and confirmed by retyping two groups, with no save-to-file; "Change password" is in the header's account menu now and Phase 9's Settings reuses it. Found while building: the page cannot use the clipboard (all permissions are denied), so main copies the recovery key through `clipboard:writeRecoveryKey`; Linux can report a POSIX locale (`en-US@posix`) that `Intl` rejects, so main cleans the regional locale (`toRegionalLocale`); and origin-ui's `success` and `destructive` text colors fail WCAG AA contrast on light backgrounds (the Users screen uses neutral badges; form error text was settled in Phase 10).

### Phase 6: Families and classes

- [x] Repositories, services, handlers, screens; uniqueness and in-use rules; CSV.
- [x] Seed: families and classes, including unused and edge-case names (section 8.1).

Owner decisions (2026-12-14, all the plan's recommendations): migration `0001` adds to `classes` the length checks `families` has (name 1–80, description ≤ 500), done before Phase 7 because the table rebuild must run while no expenses exist; names are unique without regard to case beyond ASCII through a service check on NFC-lowercased names, because SQLite's `COLLATE NOCASE` and `LIKE` fold ASCII only (the index stays as the backstop, and search stays ASCII-case-insensitive); TanStack Table 9.3.1 is added now and its `DataTable` (manual sorting and paging) is reused by Phase 7; a class may move to another family, and its expenses move with it; CSV exports every row matching the list's search, filter and sort, and the formula guard also covers tab and carriage return; form dialogs use the unsaved-changes guard; lists page in SQL with 25, 50 or 100 rows. New error codes: `SPF-2004` to `SPF-2008` (name taken, in use, not found) and `SPF-4001` (export write failed). Found while building: drizzle-kit wrote the rebuilt `classes_name_unique` index with the expression quoted as a column name, so `0001` was corrected by hand before its first commit; in a select without joins Drizzle writes column names without their table, so the count subqueries name the table on every column (`qualified()`); the services build the CSV content with header keys and the exporter translates and saves it, so the seed uses the services without an exporter.

### Phase 7: Expenses and attachments

- [x] Expenses with period selector, filters, pagination, summary, side-sheet form, money input per currency and locale.
- [x] Attachments (signature check, size limits, preview), "hide from print".
- [x] Seed: about 50,000 expenses over 24 months (services plus a repository bulk insert), generated attachments, `--currency`; measure the run time (section 8.1).

Owner decisions (2026-12-14, the plan's recommendations, Q5 revised): PDF preview with PDF.js 6.5.438 drawing on canvases, its worker bundled and served from `app://` with `useWasm: false`, as a development dependency so neither it nor its optional native canvas is packaged; the date picker is React DayPicker 10 in origin-ui's calendar, names through `Intl` and the first weekday from the regional format; the class picker is Base UI's Combobox grouped by family; `settings:get` (every role) returns the currency, and Phase 9 extends it; currency decimals are **pinned** per currency in `src/shared/currencies.ts` instead of read from `Intl`, after the end-to-end check found the Serbian dinar with 0 decimals in Electron 45 (ICU 78.2) and 2 in Node 26 (ICU 78.3) (ADR 0004); expense dates run from 1900-01-01 to 2999-12-31, future dates allowed; any role can save a copy of an attachment through the native save dialog; "hide from print" lives in memory and is cleared on lock, and the on-screen totals count every row; the expenses CSV has an ISO date, a plain decimal amount and a currency column; File → New expense (`CmdOrCtrl+N`) and the palette open the side sheet for editors and admins; an expense and its attachments change in one transaction with one audit event on `expense`, so no migration was needed; viewers open the side sheet read-only. New error codes: `SPF-4002` to `SPF-4005` (attachment type, size, count, duplicate). Found while building: totals are summed in SQL in three six-digit parts and sent as a digit string, exact past SQLite's 64-bit sum and 2⁵³; five 10 MB attachments cross IPC in one save in about 0.4 seconds (Linux e2e container); at the 1024 px minimum width the table leaves out the notes (they are in the side sheet and the CSV) and names the attachment column for screen readers only; the seed takes an internal `scale` so its tests stay fast.

### Phase 8: Dashboard, reports, print and PDF

- [x] Dashboard (F1), reports (F2), print window, PDF, CSV for reports.

Owner decisions (2026-12-15, the plan's recommendations): the hidden print window has its own preload and calls only its own channels, checked by a per-channel `sender` in the contract and the router (section 4.2, ADR 0006), and main builds the printout from the page's filters; printouts hold the table and its totals, not the charts, and the dashboard does not print; a printout holds at most 5,000 rows; the dashboard compares this month so far with the previous month up to the same day, and also shows the whole previous month; it lists the month's five largest families and classes (each opens Expenses filtered to it), a 12-month trend with the current month, and the eight latest expenses dated today or earlier; reports take a period, a grouping and an optional family, list families and classes largest first and months in order with empty months, and cover at most 120 months by month; charts are one-color bars (`chart-1`), horizontal for families and classes (the ten largest; the table has them all) and columns for months, never pies; paper follows the regional format and the user chooses the orientation; File → Print… (`CmdOrCtrl+P`) and the palette open the print options of the screen shown, and other screens say they have nothing to print; page numbers come from CSS `@page` margin boxes; `src/main/print/print-window.ts` is excluded from coverage as Electron glue. New error codes: `SPF-2009` (printout too large), `SPF-4006` (print failed) and `SPF-4007` (another printout running); a PDF that cannot be written reuses `SPF-4001`. New dependencies: Recharts 3.11.3 and its peer `react-is` 19.3.1. Found while building: origin-ui's chart writes series colors into a `<style>` element, which the CSP blocks, so `components/ui/chart.tsx` leaves it out and series take the `--color-chart-1` token directly; sandboxed preloads cannot share chunks, so electron-vite builds the two preloads with `isolatedEntries` (ADR 0005); the print channels use the namespace `printout` because channel namespaces are lowercase; `src/main/index.ts` reached the 500-line limit, so the data features' wiring moved to the tested `src/main/app/compose-handlers.ts`; on the seeded folder (50,082 expenses, Docker on macOS arm64) the dashboard answers in about 15 ms, a 24-month report in about 31 ms, and the model of one month's printout (2,090 rows) takes about 110 ms; 5,000 rows make a 193-page PDF in about 0.25 s (spike, macOS arm64). Printing through the system dialog cannot be driven by Playwright and is checked by hand on each OS; PDFs, which use the same window, are checked end to end.

### Phase 9: Settings and backup

- [x] Settings (currency rule, report title, auto-lock, update check, data folder, change password).
- [x] Audit log screen (`/audit`, F5; moved from Phase 5 by the owner).
- [x] Export and import with manifest, hashes, atomic replace and rollback.
- [x] Seed: settings (report title, auto-lock, update check); export the seeded folder and import it back as a backup round-trip check (section 8.1).

Owner decisions (2026-12-15, the plan's recommendations): the update check stays in `preferences.json` and the `settings.update_check_enabled` column stays unused; report title, auto-lock, update check and currency are for admins only; Settings is one page of cards, where every role sees Appearance, the password change and the data folder ("Open data folder"), and admins also see the app settings (one form with Save) and Backup; auto-lock is a switch with 1 to 120 minutes (origin-ui's `switch` copied in); File → Settings… (`CmdOrCtrl+,`, in the app menu on macOS) opens it; one `UPDATE` event on `settings` per save, and `EXPORT` and `IMPORT` events on `backup`, while theme and language are not audited; the audit log shows this month by default, newest first, filtered by account, action and item, with CSV export; an import needs an active administrator of the backup; one generation of `*.previous` files is kept; an interrupted import always rolls back at start-up; backups are fflate zips of stored entries under 4 GiB; the export shows an indeterminate status without cancel. New error codes: `SPF-2010` (currency in use) and `SPF-5001` to `SPF-5008` (not a backup, damaged, newer schema, too large, rolled back, busy, expired, account not an administrator); a wrong password reuses `SPF-3004` and the login delay. New dependency: fflate 0.8.4 (MIT, pure JavaScript). Found while building: fflate's streaming writer writes each entry's sizes after its data, and its streaming reader then finds the entry's end by looking for a signature that random encrypted bytes hold by chance, so the backup's writer is ours and puts the sizes in the header (ADR 0010); SQLite3MultipleCiphers has no `cipher_integrity_check`, and `integrity_check` covers it because every page is authenticated as it is read; the export's audit event is written after the backup file, so it is not inside the backup; the audit lists moved to `src/shared/audit.ts` so the screen can filter by them; `src/main/index.ts` passed 500 lines again, so the account handlers, the native dialogs and the platform check moved to the tested `src/main/app/compose-handlers.ts`, `src/main/app/native-dialogs.ts` and `src/main/lib/platform.ts`.

### Phase 10: Help, hardening and 1.0.0

- [x] Help center in 4 locales, error-code pages, About and notices.
- [ ] Owner review of translations (`locales/REVIEW.md`), the `sqlcipher` CLI check (ADR 0002), the name re-check and a manual print-dialog check on the three OS (owner tasks before `1.0.0`).
- [x] Accessibility pass (axe on every screen and theme), security review (Electron security checklist, Fuses, CSP), mutation testing, runbooks.
- [ ] `release/1.0.0` → staging rc builds → owner acceptance on all three OS → `main` → `v1.0.0`.

Owner decisions (2026-12-16, the plan's recommendations): eleven help topics (eight articles plus keyboard shortcuts, error codes and About), the dashboard folded into "Reports and printing" and a new "Settings and the data folder"; no images in help; help is one page in the shell, a topic list with search beside the article; error alerts and toasts link to `/help/error-codes/<code>`; the screens before the shell link to a read-only help at `/guide` that needs no session; form error text uses the text color with the red icon and border, because origin-ui's red text fails WCAG AA on light backgrounds (no `DESIGN.md` token change); Portuguese is Brazilian throughout, the tag stays `pt`; Stryker records a baseline and fails 5 points under it, weekly only; `codeql.yml`, `scorecard.yml` and `scheduled.yml` are added; installed apps cannot open the developer tools (`devTools: !app.isPackaged`); `release/1.0.0`'s rc builds also serve as the first run of the release pipeline and the rc → rc update test; translation review, the `sqlcipher` CLI check, the name re-check and the manual print dialog on the three OS are the owner's before `1.0.0`. New dependencies: react-markdown 10.1.0 (MIT, with its unified and micromark packages, all MIT or ISC) and, for development, Stryker 10.1.1 (Apache-2.0). Found while building: at 200% zoom the header's search button pushed the page sideways on every screen, so it now shrinks first (WCAG 1.4.10); locking while a help page was open must reach the lock screen, so error links and the Help command pick `/help` or `/guide` from the session instead of the gate rewriting `/help`; the session query key moved to `src/renderer/src/app/session-key.ts` so app-wide hooks can read the session without an import cycle; Stryker runs only the node tests (`vitest.mutation.config.ts`), and two TypeScript checkers with two runners needed more than the 7.6 GB the Docker VM has, so it runs with a concurrency of 2; the baseline (3,140 mutants, about 33 minutes) scored 82.52%, so `thresholds.break` is 77. The security review is in `docs/security/review-1.0.0.md` and the recovery runbook in `docs/runbooks/recovery.md`.

### Later versions

- **1.1.0:** budgets per family with alerts (F7), Excel export (F8).
- **Backlog:** recurring expenses; tags; multiple currencies with manually entered exchange rates; code signing if the project ever gets a budget; an Expo mobile app reusing `src/shared/` (would turn the repository into an npm workspaces monorepo).

---

## 13. Risks

| Risk                                                                                                       | Mitigation                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unsigned builds trigger SmartScreen and Gatekeeper; no macOS auto-update                                   | Documented install steps; notify-only updates on macOS; checksums published with each release                                                                                                                                                                                               |
| Native modules across 3 OS and 2 macOS architectures                                                       | Phase 2 spike: Node-API prebuilds load under Node and Electron; since Phase 3 the packaged smoke test loads them from the packaged app on every run (Linux, Windows; macOS arm64 and x64 advisory), replacing the `native-spike-*` jobs; each macOS architecture packages on its own runner |
| SQLCipher backup or format behaves differently than expected                                               | Phase 2 spike: the online backup API refuses an encrypted source, so the copy uses `VACUUM INTO` (ADR 0003); round-trip integration test in Phase 9. Owner to confirm the file opens with the `sqlcipher` CLI (ADR 0002)                                                                    |
| Users lose every password and the recovery key                                                             | Wizard forces recovery-key confirmation; help and Settings explain it; admins can issue a new recovery key                                                                                                                                                                                  |
| `Documents` synced by OneDrive or iCloud corrupts the database                                             | `journal_mode = DELETE`, single-instance lock, warning in help; database closed on lock and quit                                                                                                                                                                                            |
| 100% coverage on Electron glue                                                                             | Thin bootstrap files excluded and covered by end-to-end tests; logic kept in Electron-free services                                                                                                                                                                                         |
| Translation quality in 4 locales                                                                           | Owner review tracked in `locales/REVIEW.md`; missing-key test                                                                                                                                                                                                                               |
| Name confusion with similarly named apps (Fold, Spendful)                                                  | Distinct name chosen (O1); recheck app stores and GitHub before `1.0.0`                                                                                                                                                                                                                     |
| A UI dependency needs inline styles or `eval` under the strict CSP                                         | Phase 2 spike done: Recharts clean, Base UI clean with `CSPProvider disableStyleElements`, `sonner` injects a blocked `<style>`, so Base UI's Toast replaces it (Phase 4); Zod `jitless`; replace the dependency rather than loosen the CSP (ADR 0005)                                      |
| Electron security releases                                                                                 | Pinned version, Dependabot, weekly check in `scheduled.yml`                                                                                                                                                                                                                                 |
| Fuses stop Playwright from driving a packaged app (`EnableNodeCliInspectArguments` off blocks `--inspect`) | Resolved in Phase 3: end-to-end tests run on the unfused electron-vite build; packaged builds are checked by a smoke test that does not use Playwright (ADR 0007). The Fuse is never weakened                                                                                               |

---

## 14. Deviations from the charter

| #   | Charter rule                                                                              | Deviation and reason                                                                                                                     |
| --- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | Product types `web`, `api`, `cms`, `ssg`, `mobile`; path `company/product/type`           | New type `desktop`; repository named `spendfold_desktop` by the owner, following the `<product>_<type>` pattern of `moliveda_web`.       |
| V2  | Prisma for Node.js databases                                                              | Drizzle (ADR 0001).                                                                                                                      |
| V3  | REST API versioning, `/health` and `/ready`, metrics and traces, Kubernetes, cloud deploy | Not applicable: no server. The typed IPC contract is versioned with the app; diagnostics are local logs.                                 |
| V4  | Logs as JSON to stdout                                                                    | JSON to rotating files (a desktop app has no log collector).                                                                             |
| V5  | Docker Compose for local, cloud services for staging and production                       | Compose for checks and Linux end-to-end tests only; staging and production are installers on GitHub.                                     |
| V6  | OAuth 2.0 / OpenID Connect                                                                | Offline local accounts with Argon2id key wrapping (no identity provider).                                                                |
| V7  | Money as float (owner's first answer)                                                     | Integer minor units, approved by the owner (D12).                                                                                        |
| V8  | `zod` file per form                                                                       | Schemas live in `src/shared/schemas/` (main also validates them); each renderer feature has a `zod.ts` that re-exports and extends them. |

---

## Appendix A: SaGip feature and defect map

| SaGip (C#)                                                                 | Spendfold                                                            |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| First-run window with hardcoded serial                                     | Setup wizard, no serial, recovery key                                |
| Plaintext `User.bin` login                                                 | Argon2id key wrapping, roles, auto-lock                              |
| One `.db` per month, families and classes copied monthly                   | One encrypted database, period filters                               |
| Hardcoded database password `14A73B`                                       | Key derived per user, never stored in clear                          |
| SQL built from user input (injection)                                      | Drizzle parameterised queries, Zod-validated IPC                     |
| Class and family referenced by name                                        | Foreign keys, `RESTRICT`, rename-safe                                |
| IDs renumbered after delete                                                | Stable IDs                                                           |
| Amounts as `REAL`                                                          | Integer minor units, app-wide currency                               |
| Mixed date formats                                                         | ISO storage, OS regional display                                     |
| Receipt file moved and renamed `.bmp`; path stored in "Numero Comprobante" | Receipt number field; attachments copied into the encrypted database |
| Backup copied the database onto itself; restore moved the user's file      | Export and import bundle with hashes, atomic replace and rollback    |
| Lists limited to the current month; fixed presets                          | Any period, free ranges, pagination, summary                         |
| Wrong minimum-amount calculation                                           | SQL aggregates, tested                                               |
| DGVPrinter and iTextSharp (AGPL conflict in a paid app)                    | HTML report, system print dialog, `printToPDF`                       |
| Manual, error codes and license as PDFs                                    | Translated in-app help, error-code pages, About                      |
| Several separate windows                                                   | One window, sidebar navigation, dialogs                              |
| Windows only, Spanish only                                                 | Windows, macOS, Linux; en, es, fr, pt                                |
