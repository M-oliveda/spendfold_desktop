---
name: verify
description: Run the project's quality gates (npm run verify) through Docker Compose and report each gate's result. Use before telling the owner that work is ready, or when asked to check, verify or validate the project.
argument-hint: "[--e2e]"
allowed-tools: Bash(command -v docker) Bash(docker compose run --rm dev npm run *) Bash(docker compose exec dev npm run *) Bash(docker compose --profile e2e run --rm e2e)
---

Run the gates exactly as `AGENTS.md` (Mandatory Rule 2, "Commands", "Definition of done") requires, then report.

1. Check that Docker exists: `command -v docker`. If it does not, say so and run the same scripts on the host (`npm run <script>`); never skip a gate because Docker is missing.
2. Run `docker compose run --rm dev npm run verify` (or `docker compose exec dev npm run verify` when the `dev` service is already running). It runs, in order and stopping at the first failure: `format:check`, `lint`, `check:locales`, `typecheck`, `test:coverage` (100% gate) and `build`. After a lockfile change, the container's `node_modules` volume is stale: run `docker compose run --rm dev npm ci` first.
3. When screens, IPC channels, locales, the main-process bootstrap or `e2e/` changed, or when `$ARGUMENTS` contains `--e2e`, also run the Linux end-to-end tests: `docker compose --profile e2e run --rm e2e`. Windows and macOS end-to-end tests are host-only (`npm run build && npm run test:e2e`); on the owner's Mac, say whether they ran (D35), and never claim Windows was verified locally.
4. Do not fix anything inside this skill. If a gate fails, stop and report it.

Report as a table with one row per gate: the gate, where it ran (container or host, and the OS), and the result. For a failure, quote the first relevant lines of its output (file, line and message) and name the gates that did not run because of it. Never claim a gate passed unless it ran in this session, and never suggest silencing a lint finding (Mandatory Rule 6) or lowering the coverage threshold.
