# Spendfold

**Spendfold** is an offline desktop application for recording and analysing expenses on Windows, macOS and Linux. Expenses are organised as **Families → Classes → Expenses**, with receipt attachments, filtered lists, reports, printing, PDF and CSV export, and manual backup and restore. Everything is stored on your computer in one encrypted database, unlocked with your password. The app is available in English (default), Spanish, French and Portuguese, including its in-app help, and sends nothing over the network except an optional update check.

Spendfold is a full redesign of _SaGip_, a Windows Forms application the author wrote in 2017, rebuilt on Electron and Node.js.

> **Status:** Phase 10 (help center, accessibility and security review), the last phase before `1.0.0`. The first run creates an encrypted data folder and an administrator through a setup wizard with a recovery key; accounts sign in on a lock screen, roles limit what each one can do, and the app locks itself after inactivity, on sleep or from the menu. Families, classes and expenses work: expenses over any period with filters, totals, CSV export, "hide from print", and receipt attachments previewed in the app. The dashboard compares this month with the last, reports group any period by family, class or month with a chart, and lists and reports print through the system dialog or save as PDF. Admins change the settings, read the audit log and export or import backups. The help center explains every screen and error code in four languages. CI packages, smoke-tests and delivers installers for every environment; no release has been published yet. The architecture, decisions and roadmap are in [`MASTERPLAN.md`](./MASTERPLAN.md).

## Table of contents

- [Spendfold](#spendfold)
  - [Table of contents](#table-of-contents)
  - [Features](#features)
  - [Tools and technologies](#tools-and-technologies)
  - [Architecture](#architecture)
  - [Download and install](#download-and-install)
  - [Your data and security](#your-data-and-security)
  - [Getting started (development)](#getting-started-development)
    - [Requirements](#requirements)
    - [Install and run](#install-and-run)
  - [Scripts](#scripts)
  - [Docker operations 🐳](#docker-operations-)
    - [1. Local checks](#1-local-checks)
    - [2. Executing commands inside a container](#2-executing-commands-inside-a-container)
    - [3. Image targets](#3-image-targets)
    - [4. Preview, development, staging and production](#4-preview-development-staging-and-production)
  - [Environments and delivery](#environments-and-delivery)
  - [Environment variables](#environment-variables)
  - [Testing and quality](#testing-and-quality)
  - [Known gaps](#known-gaps)
  - [Contributions](#contributions)
  - [Assets and credits](#assets-and-credits)
  - [License](#license)

## Features

- **Families, classes and expenses** with unique names, safe renames and deletes that are blocked while a record is in use.
- **Receipts:** a receipt number plus image and PDF attachments (PNG, JPEG, WebP, PDF), previewed in the app and stored inside the encrypted database.
- **Lists** over any period with filters, sorting, pagination and a summary (count, total, average, minimum, maximum).
- **Dashboard and reports** grouped by family, class or month, with charts.
- **Printing, PDF and CSV** for lists and reports; a row can be hidden from a printout without deleting it.
- **Accounts and roles** (`ADMIN`, `EDITOR`, `VIEWER`), auto-lock after inactivity, a recovery key, and an audit log for admins.
- **One app-wide currency**, chosen at setup; amounts and dates follow your operating system's regional format.
- **Manual backup:** export to a single `.spendfold` file and import it again; an import that fails puts the previous data back.
- **Command palette** (`Ctrl/Cmd+K`), keyboard shortcuts, light, dark and system themes.
- **Help center** in English, Spanish, French and Portuguese (Help → Spendfold Help, `F1` or `Cmd+?`): searchable guides, the keyboard shortcuts, and every error code with its cause and what to do. Each error message links to its entry, and the help opens from the sign-in and setup screens without an account.

Planned for `1.1.0`: monthly budgets per family with alerts, and Excel export.

## Tools and technologies

| Area                 | Tools                                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Desktop runtime      | Electron, electron-vite, electron-builder, electron-updater                                                                         |
| Language             | TypeScript (`strict`)                                                                                                               |
| UI                   | React, React Router, Tailwind CSS, components from the author's `origin-ui` design system on Base UI (rules in `DESIGN.md`), Lucide |
| Data and state       | TanStack Query (over IPC), TanStack Table, Zustand                                                                                  |
| Forms and validation | React Hook Form, Zod (one typed IPC contract shared by every process)                                                               |
| Internationalization | i18next and react-i18next (`en`, `es`, `fr`, `pt`), `Intl` for numbers, currency and dates                                          |
| Charts               | Recharts through origin-ui                                                                                                          |
| Database             | SQLite encrypted with SQLCipher (`better-sqlite3-multiple-ciphers`), Drizzle ORM and drizzle-kit migrations                         |
| Security             | Argon2id (`@node-rs/argon2`) and AES-256-GCM key wrapping, strict CSP, `app://` protocol, sandboxed renderer, Electron Fuses        |
| Logging              | Winston (JSON lines to rotating local files)                                                                                        |
| Testing              | Vitest, Testing Library, Playwright (`_electron`), axe, Stryker (100% unit and integration coverage)                                |
| Code quality         | ESLint, Prettier, Husky, lint-staged, gitleaks, Gitmoji commit messages                                                             |
| Containers           | Docker (multi-stage) and Docker Compose for checks and Linux end-to-end tests                                                       |
| CI and delivery      | GitHub Actions, GitHub Releases                                                                                                     |

Exact versions are in `MASTERPLAN.md` section 3 and, once scaffolded, pinned in `package.json`.

## Architecture

```mermaid
flowchart LR
    R["Renderer<br/>React SPA, sandboxed"] -->|"window.spendfold.*"| P["Preload<br/>typed API from the contract"]
    P -->|"ipcRenderer.invoke<br/>(allow-listed channels)"| M["Main process<br/>IPC router, services"]
    M --> DB[("spendfold.db<br/>SQLCipher")]
    M --> K["keyring.json<br/>wrapped data keys"]
    M --> L["logs/"]
    M -.->|"update check only"| GH["GitHub Releases"]
```

- **Main process** (Node.js): app lifecycle, the window and native menu, the `app://spendfold/` protocol and Content-Security-Policy, the IPC router, the feature services and Drizzle repositories, the session and key handling, printing and PDF, the updater and logging.
- **Preload:** exposes only a typed API generated from `src/shared/ipc/contract.ts`.
- **Renderer:** a sandboxed React SPA with no Node.js access.
- **`src/shared/`:** the IPC contract, Zod schemas, money and date helpers, error codes and roles, used by all three.

Every IPC call goes through the same checks: sender, allow-listed channel, Zod input, session and role, service, Zod output, and a `{ ok, data | error }` result envelope. See `MASTERPLAN.md` section 4 for the full design.

## Download and install

Releases (from `1.0.0`) and release candidates are published on the repository's [Releases](https://github.com/M-oliveda/spendfold_desktop/releases) page; preview and development builds are attached to their CI runs:

| OS      | Files                                                    | Updates                                    |
| ------- | -------------------------------------------------------- | ------------------------------------------ |
| Windows | `.exe` installer (x64), for all users or only you        | Automatic, after you agree                 |
| macOS   | `.dmg` and `.zip`, Intel (x64) and Apple Silicon (arm64) | The app tells you and links to the release |
| Linux   | `.AppImage` and `.deb` (x64)                             | Automatic for AppImage; notice for `.deb`  |

Each release lists SHA-256 checksums for its files.

**The builds are not code-signed** (a free project), so your operating system warns you the first time:

- **Windows (SmartScreen):** select **More info**, then **Run anyway**.
- **macOS (Gatekeeper):** open the app once, then go to **System Settings → Privacy & Security** and select **Open Anyway**. If macOS says the app is damaged, run `xattr -dr com.apple.quarantine /Applications/Spendfold.app`.

Full steps, including Linux and checking the checksums: [`docs/runbooks/install-unsigned-builds.md`](./docs/runbooks/install-unsigned-builds.md).

## Your data and security

- Your data lives in `Documents/Spendfold` (or the app's data folder when `Documents` does not exist); Settings shows the path.
- The database is encrypted with SQLCipher. Its key is random, and it is stored only wrapped with a key derived from each user's password (Argon2id) and from the **recovery key** shown once at setup.
- **Keep the recovery key safe.** If every password and the recovery key are lost, the data cannot be recovered by anyone.
- Attachments are copied into the encrypted database; your original files are never moved.
- A backup (`.spendfold`) holds the encrypted database and the wrapped keys, so it opens only with a password or the recovery key valid when it was made. After an import, the replaced files stay in the data folder as `*.previous` until the next import.
- Spendfold makes no network requests except the update check, which can be turned off in Settings and sends no personal data. There is no telemetry or crash upload.
- Logs stay on your computer (Help → **Open logs folder**) and never contain passwords, keys, amounts or notes.

## Getting started (development)

### Requirements

- Node.js 26 (see `.nvmrc`) and npm. Needed on the host to run the app, build installers and run the Git hooks, even when you run the checks in Docker.
- [gitleaks](https://github.com/gitleaks/gitleaks) on the host (`brew install gitleaks`). The `pre-commit` hook fails without it.
- [jq](https://jqlang.org) on the host if you use Claude Code (`brew install jq`). The project hook in `.claude/hooks/` needs it.
- Docker and Docker Compose (the default way to run every check).
- On Linux hosts, the system libraries Electron needs to open a window.

### Install and run

```bash
git clone https://github.com/M-oliveda/spendfold_desktop.git
cd spendfold_desktop
nvm use
npm ci                       # installs the Husky hooks; native modules are prebuilt (Node-API)
cp .env.example .env         # optional: local overrides such as LOG_LEVEL
npm run dev                  # opens the app on the host, with data in Documents/Spendfold-local
docker compose run --rm dev npm run verify   # every check, in a container
```

### Sample data

To try every screen with realistic data, build a seeded data folder (see `MASTERPLAN.md` section 8.1). It holds the encrypted database and keyring with five accounts: `admin`, `editor`, `viewer`, `newhire` (must change the password at the first sign-in) and `former` (inactive, cannot sign in), 8 families and 30 classes (including an unused family and class to try deleting, accented names and names at the length limits), about 50,000 expenses over the 24 months up to `--anchor` (with edge cases such as one minor unit, the largest amount and notes at the 1,000-character limit), and 40 expenses with PNG, JPEG, WebP and PDF attachments, and settings (report title "Spendfold sample data", auto-lock after 15 minutes, update check on). Set `SPENDFOLD_SEED_PASSWORD` in your `.env` first (12 to 256 characters): every active seeded account uses it. The recovery key is not printed; sign in as `admin` and create a new one from Users to try the recovery flow.

```bash
docker compose run --rm -e SPENDFOLD_DATA_DIR=/app/.local-data dev npm run db:seed
SPENDFOLD_DATA_DIR="$PWD/.local-data" npm run dev
```

To rebuild a seeded folder (close the app first), pass `--reset` after `--`, so npm hands it to the script: `docker compose run --rm -e SPENDFOLD_DATA_DIR=/app/.local-data dev npm run db:seed -- --reset`. Rebuild whenever the dataset changes: `seed-manifest.json` records the `seedVersion` that built the folder, and the seed names it when it refuses a folder built by an older version. The Dashboard and Reports have no data of their own; they are computed from the seeded expenses, so a folder from before the expenses step shows them empty.

Options: `--reset` (rebuild a folder the seed created), `--currency <ISO 4217>` (default `USD`) and `--anchor <YYYY-MM-DD>` (the dataset's "today", default today). Without Docker, run the same script with Electron's Node.js: `SPENDFOLD_DATA_DIR="$PWD/.local-data" ELECTRON_RUN_AS_NODE=1 npx electron --env-file-if-exists=.env scripts/seed.ts`.

The seed is deterministic (same options and `--anchor` date, same data), refuses `Documents/Spendfold*` and the app's own data folders, builds in a temporary folder that it renames into place, and is never part of an installer. `.local-data/` is gitignored.

**Editors.** Prettier (`.prettierrc.json`) is the single source of formatting, and `npm run format:check` enforces it in the hooks and CI whatever editor you use. `.editorconfig` sets the basics (UTF-8, LF, 2 spaces, final newline) for any editor, and `.markdownlint.json` holds the Markdown rules.

- **VS Code:** install the recommended extensions when prompted (`.vscode/extensions.json`). The shared settings in `.vscode/settings.json` format on save with Prettier.
- **Zed:** `.zed/settings.json` turns on format on save. Zed reads `.editorconfig` and uses the project's Prettier from `node_modules`, so run `npm ci` first.
- **Other editors** (JetBrains, Neovim, Sublime Text): enable EditorConfig support and Prettier format on save, using the project's Prettier.

## Scripts

Scripts marked with a phase arrive with that phase of `MASTERPLAN.md` section 12:

| Command                           | What it does                                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Start the app with hot reloading (host only)                                                                                                                                                      |
| `npm run build`                   | Build main, preload and renderer with electron-vite                                                                                                                                               |
| `npm run package`                 | Build the installers for the current OS with electron-builder (host only; `APP_ENV` picks the environment, default `local`; extra arguments go to electron-builder, for example `-- --mac --x64`) |
| `npm run package:dir`             | Same, unpacked only (`release/<os>-unpacked`), for a quick local check                                                                                                                            |
| `npm run smoke:packaged -- <app>` | Packaged smoke test: check the Fuses, launch the unpacked app on a temporary data folder, wait for it to start and quit cleanly (for example `-- "release/mac-arm64/Spendfold Local.app"`)        |
| `npm run check:no-seed`           | Fail when the build (`out/`), or a packaged `app.asar` given after `--`, contains development seed code                                                                                           |
| `npm run check:electron`          | Fail when the pinned Electron has left the three supported majors or a newer patch of it is out (reads Electron's public release list; weekly in `scheduled.yml`)                                 |
| `npm run verify`                  | Run every gate below in order, ending with the build and `check:no-seed` (what CI and the definition of done use)                                                                                 |
| `npm run lint`                    | ESLint on the whole project (zero warnings)                                                                                                                                                       |
| `npm run format`                  | Format all files with Prettier                                                                                                                                                                    |
| `npm run format:check`            | Check formatting without writing                                                                                                                                                                  |
| `npm run check:locales`           | Fail when a translation key is missing, empty or extra in any locale, or a help article differs from English in its sections or help links                                                        |
| `npm run typecheck`               | Type-check the main and preload, renderer and end-to-end projects                                                                                                                                 |
| `npm run test`                    | Run unit and integration tests once                                                                                                                                                               |
| `npm run test:watch`              | Run tests in watch mode                                                                                                                                                                           |
| `npm run test:coverage`           | Run tests and fail below 100% coverage                                                                                                                                                            |
| `npm run test:e2e`                | Run Playwright end-to-end tests against the built app (`npm run build` first)                                                                                                                     |
| `npm run test:mutation`           | Run StrykerJS mutation tests on `src/shared/` and `src/main/features/` (slow; reports in `reports/mutation/`)                                                                                     |
| `npm run db:seed`                 | Build a seeded data folder in `SPENDFOLD_DATA_DIR` (see [Sample data](#sample-data))                                                                                                              |

Before opening a pull request, run `docker compose run --rm dev npm run verify`.

Git hooks (Husky, run on the host): `pre-commit` blocks secret and database files, runs gitleaks, lint-staged and the typecheck; `commit-msg` enforces [Gitmoji](https://gitmoji.dev) messages (`:sparkles: Add expense side sheet`); `pre-push` runs the tests related to your changes.

**Commits must be signed** (`git config commit.gpgsign true` with your GPG key). The rulesets on `main` and `develop` reject unsigned commits, and `pre-commit` fails early if signing is off.

## Docker operations 🐳

Spendfold is a desktop app, not a server, so Docker is used for **checks and Linux end-to-end tests only**. Opening the app window, building installers, and end-to-end tests on Windows and macOS run on the host.

### 1. Local checks

The `dev` service mounts the repository and keeps its own Linux `node_modules` in a named volume; the host keeps its own, and the two are never shared. The native modules ship prebuilt Node-API binaries, which load under both Node.js and Electron.

```bash
docker compose up -d dev                 # start the service in the background
docker compose exec dev npm run verify   # run every gate
docker compose down                      # stop it
```

### 2. Executing commands inside a container

```bash
# One-off run without starting the stack
docker compose run --rm dev npm run test

# In the running service
docker compose exec dev npm run lint
docker compose exec dev npm run test:coverage

# Linux end-to-end tests (Xvfb, Electron system libraries)
docker compose --profile e2e run --rm e2e

# Refresh the node_modules volumes after a lockfile change
docker compose run --rm dev npm ci
docker compose --profile e2e run --rm e2e npm ci
# or rebuild them from scratch
docker compose down -v && docker compose build dev
```

### 3. Image targets

The single multi-stage `Dockerfile` has these targets:

| Target | Purpose                                                                 |
| ------ | ----------------------------------------------------------------------- |
| `base` | Node.js 26 slim and the build tools native modules need                 |
| `deps` | `npm ci` from the lockfile                                              |
| `dev`  | Lint, typecheck, unit, integration and coverage                         |
| `e2e`  | `deps` plus Xvfb, the Electron system libraries and the Electron binary |

There is no runtime image.

### 4. Preview, development, staging and production

These environments do **not** use Docker Compose. They are installers built by GitHub Actions on Windows, macOS and Linux runners (see below).

## Environments and delivery

| Environment | Source            | Version              | Installs as / data folder                           | Delivery                                         | Updates        |
| ----------- | ----------------- | -------------------- | --------------------------------------------------- | ------------------------------------------------ | -------------- |
| Local       | any branch        | from `package.json`  | `Spendfold Local` / `Documents/Spendfold-local`     | `npm run dev`, or `npm run package`              | off            |
| Preview     | PR into `develop` | `X.Y.Z-pr.<n>.<run>` | `Spendfold Preview` / `Documents/Spendfold-preview` | GitHub Actions artifacts (14 days), linked on PR | off            |
| Development | `develop`         | `X.Y.Z-dev.<run>`    | `Spendfold Dev` / `Documents/Spendfold-dev`         | GitHub Actions artifacts (30 days)               | off            |
| Staging     | `release/x.y.z`   | `X.Y.Z-rc.<n>`       | `Spendfold RC` / `Documents/Spendfold-rc`           | GitHub **pre-release** `vX.Y.Z-rc.<n>`           | rc channel     |
| Production  | `main`            | `X.Y.Z`              | `Spendfold` / `Documents/Spendfold`                 | GitHub **release** `vX.Y.Z`                      | stable channel |

- Each environment has its own app ID and data folder, so test builds install beside production without touching real data.
- Every CI run builds its environment's installers **once** (the `package` jobs): Windows and Linux on every run, macOS (Apple Silicon and Intel) as an advisory job. Each is checked for seed code and smoke-tested, then kept as an artifact. They are delivered only after the single required check, `CI passed`, succeeds; the release workflows publish exactly those files, with the update metadata and a `SHA256SUMS.txt`, and require the macOS builds (ADR 0007).
- **Releasing:** create `release/x.y.z` from `develop`, bump the version (`npm version x.y.z --no-git-tag-version`), test the rc builds, then merge into `main`. `release.yml` publishes `vX.Y.Z`; tags are created only by the release workflows. Merge back into `develop` afterwards. Steps: [`docs/runbooks/release.md`](./docs/runbooks/release.md).
- **Rollback:** mark the bad release as a pre-release so updaters stop offering it, then publish a fixed `X.Y.Z+1`. Database migrations are forward-only and never rolled back in place. See [`docs/runbooks/rollback.md`](./docs/runbooks/rollback.md).
- **Helping a user recover:** forgotten passwords, a lost recovery key, an incomplete data folder or an interrupted import: [`docs/runbooks/recovery.md`](./docs/runbooks/recovery.md).

`MASTERPLAN.md` section 10 describes the workflows (`ci.yml`, `build-artifacts.yml`, `release-rc.yml`, `release.yml`, `codeql.yml`, `scorecard.yml`, `scheduled.yml`).

## Environment variables

The app needs **no secrets** at runtime. Copy `.env.example` to `.env` for local overrides; never commit `.env`.

| Variable                                                 | Used in                     | Example / allowed values                                             | Description                                                                                                                         |
| -------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `APP_ENV`                                                | build time                  | `local`, `preview`, `development`, `staging`, `production`           | Selects the app ID, product name, data folder and update channel                                                                    |
| `LOG_LEVEL`                                              | development and tests       | `debug` (local default), `info` (default otherwise), `warn`, `error` | Winston log level override                                                                                                          |
| `SPENDFOLD_DATA_DIR`                                     | development and tests       | an absolute path to a temporary folder                               | Replaces the data folder (and holds Electron's profile, so one instance runs per folder); end-to-end tests use a fresh one per test |
| `SPENDFOLD_SEED_PASSWORD`                                | development only            | a throwaway password of your choice                                  | Password for every account `npm run db:seed` creates; required by the seed                                                          |
| `GH_TOKEN`                                               | CI only                     | set from the workflow's `GITHUB_TOKEN`                               | Lets the release jobs create GitHub releases with `gh` (electron-builder never publishes); never set it on your computer            |
| `BUILD_RUN_NUMBER`, `BUILD_PR_NUMBER`, `BUILD_RC_NUMBER` | CI only (`npm run package`) | set by `ci.yml`'s `profile` job                                      | The numbers in a preview (`-pr.<n>.<run>`), development (`-dev.<run>`) or staging (`-rc.<n>`) version                               |

## Testing and quality

- **Unit and integration:** Vitest with a **100%** coverage gate. Integration tests use a real encrypted SQLite file with migrations applied and real Argon2id. The only exceptions are file-level exclusions for Electron bootstrap code in `vitest.config.ts`, each justified in a comment.
- **Components:** Testing Library on every screen, with IPC mocked at the `window.spendfold` boundary.
- **End to end:** Playwright launches the app with a temporary data folder and covers setup, lock and unlock, roles, every feature, print to PDF, CSV, backup and import, language and theme, with axe accessibility checks on every screen. Linux runs in Docker and Windows on a CI runner; both must pass before a merge. **macOS is tested locally** on the maintainer's Mac (`npm run test:e2e`) before every merge and release. CI also runs macOS on pushes to `main`, `develop`, `release/**` and `hotfix/**`, but only as an advisory check: GitHub's macOS runners are often unavailable, so that job never blocks a merge.
- **Visual snapshots:** Playwright screenshots of the shell at 1024 × 700, 1440 and 1920 px wide in both themes (`e2e/visual.spec.ts`). Text renders differently on each OS, so the reference images are Linux only and taken in the Docker `e2e` container; refresh them after an intended UI change with `docker compose --profile e2e run --rm e2e sh -c "npm run build && xvfb-run --auto-servernum npx playwright test visual --update-snapshots"` and review the images before committing them.
- **Packaged smoke test:** on every CI run, each OS's packaged app has its Electron Fuses read back and compared with `electron-builder.yml`, is launched on a temporary data folder until its log shows the native modules and the window loaded, and must quit cleanly (`npm run smoke:packaged`; Linux in the Docker `e2e` container). It runs without Playwright, because the Fuses block the debugger Playwright needs.
- **Accessibility modes:** `e2e/a11y-modes.spec.ts` checks keyboard-only use, reduced motion, forced colors (high contrast) and reflow at 200% zoom; axe also runs on the help pages, the help before sign-in and a form error.
- **Mutation testing:** Stryker on `src/shared/` and `src/main/features/` (`stryker.config.json`, with the node tests only through `vitest.mutation.config.ts`), weekly in `scheduled.yml` and never on pull requests. The first measured score was 82.52%, so the run fails below 77 (`thresholds.break`). Run it with `docker compose run --rm dev npm run test:mutation`; at the default concurrency of 2 it takes about 33 minutes and fits in a 7.6 GB Docker VM.
- **Electron security releases:** `npm run check:electron`, weekly.
- **Security scanning:** CodeQL and OpenSSF Scorecard; gitleaks, `npm audit`, dependency review and REUSE in CI. The 1.0.0 review against Electron's security checklist is in [`docs/security/review-1.0.0.md`](./docs/security/review-1.0.0.md).
- **Accessibility target:** WCAG 2.2 AA.

## Known gaps

- Builds are not code-signed, so Windows and macOS warn on first launch, and macOS cannot update itself; the app links to the new release instead.
- If every password and the recovery key are lost, the data cannot be recovered. This is by design.
- Backups are manual (Settings → Backup → Export backup); there are no automatic backups. A backup must be smaller than 4 GiB, and it can be imported only with the username and password of an active administrator in it.
- One currency for the whole app. It can be changed only while no expenses exist.
- Keeping the data folder in a synced folder (OneDrive, iCloud Drive) is supported but not recommended; never open the same database from two computers at once.
- SaGip `.db` files cannot be imported.

## Contributions

This is a personal showcase project, so outside contributions (pull requests, issues, feature requests) are not accepted. You are welcome to read the code and learn from it under the terms of the license. To report a security problem, follow [`SECURITY.md`](./SECURITY.md).

## Assets and credits

- **Components:** the author's `origin-ui` design system, built on [shadcn/ui](https://ui.shadcn.com) and [Base UI](https://base-ui.com) (MIT, see `THIRD_PARTY_NOTICES.md`).
- **Icons:** [Lucide](https://lucide.dev) (ISC license).
- **Fonts:** bundled through Fontsource under their own open font licenses (see `THIRD_PARTY_NOTICES.md`).
- **Author:** developed by Mauricio Oliveda.

## License

- **Source code:** GNU Affero General Public License v3.0 only (`AGPL-3.0-only`). See [`LICENSE`](./LICENSE).
- **Branding:** the Spendfold name and icon are the author's and are not covered by the AGPL. Forks must use their own name and icon.
- Third-party components keep their original licenses. See `THIRD_PARTY_NOTICES.md`.
- The split is described in machine-readable form in `REUSE.toml`.
