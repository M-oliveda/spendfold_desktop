# 0007. Distribute unsigned builds through GitHub, built once per run

- Status: accepted
- Date: 2026-12-12
- Source: `MASTERPLAN.md` D24 to D27, sections 4.12, 7, 10.1 and 10.2, open item O3; Phase 3 owner decisions

## Context

Spendfold is a free personal project without a budget for an Apple Developer ID or a Windows code-signing certificate (D24). It still needs a ready-to-install build for every environment (preview, development, staging, production; section 10.1) on Windows, macOS (Apple Silicon and Intel) and Linux, and updates without a server (D25). Native modules (SQLCipher and Argon2) must load from the packaged app, and the Electron Fuses of section 4.1 must stay on, which stops Playwright from driving a packaged app (`EnableNodeCliInspectArguments` off blocks the inspector it needs).

## Decision

- **Packaging:** electron-builder (`electron-builder.yml`) with `--publish never`: Windows NSIS (assisted, "all users" or "only me", D27, x64), macOS dmg and zip **ad-hoc signed** (`mac.identity: "-"`, hardened runtime with the `disable-library-validation` entitlement, never notarized), Linux AppImage and `.deb` (x64). Fuses are set by `electronFuses`; ASAR integrity is checked on macOS and Windows. Each OS packages on its own runner; macOS builds each architecture natively, because `@node-rs/argon2` installs only the runner's binary.
- **Per-environment builds:** `scripts/lib/build-profile.ts` stamps the version (`X.Y.Z-pr.<n>.<run>`, `-dev.<run>`, `-rc.<n>`, `X.Y.Z`) and gives each environment its own app ID, product name, Linux executable and `.deb` package, so they install side by side.
- **Built once per run:** `ci.yml`'s `package` jobs build, check (`check:no-seed`, the packaged smoke test) and upload the installers. `build-artifacts.yml`, `release-rc.yml` and `release.yml` only deliver those same files after `CI passed`; nothing is rebuilt between the test and the publication. Releases are created as drafts and published only when every asset is uploaded, with merged macOS update metadata and `SHA256SUMS.txt` (`scripts/release-assets.ts`).
- **Packaged smoke test without Playwright** (`scripts/smoke-packaged.ts`): it reads the Fuses back and compares them with `electron-builder.yml`, launches the packaged app on a temporary data folder, waits for its log to show the native modules and the window loaded, asks it to quit (SIGTERM, or `taskkill` without `/F` on Windows) and requires a clean exit. The Fuses are never weakened for a test; end-to-end tests keep running on the unfused electron-vite build.
- **Updates (O3 resolved):** electron-updater with the GitHub provider. Windows NSIS and Linux AppImage download in the background and install after the user agrees; macOS (unsigned apps cannot replace themselves) and `.deb` only notify and link to the release page. Staging uses the custom channel `rc`: electron-updater's GitHub provider (6.8.11, `GitHubProvider.getLatestVersion`) matches a release whose pre-release tag is the same as the running version's (`rc`) and reads `rc*.yml`, which electron-builder writes with `publish.channel: rc`. The `-beta` fallback of O3 is not needed.

## Consequences

- Users see SmartScreen and Gatekeeper warnings and must allow the app once; `docs/runbooks/install-unsigned-builds.md` explains it. macOS users update by hand.
- The installers carry only the running platform's SQLCipher binary (the module ships eight; `files` patterns drop the rest and the C sources, about 31 MB).
- The Windows and macOS packaging jobs, the PR comment and the release workflows run only on GitHub; with one push per phase (`AGENTS.md`), they are first proven at the phase's push. macOS jobs are advisory in `CI passed` (D35) but required by the release workflows.
- The `rc` channel is confirmed from the updater's source; a live `release/0.1.0` test (deferred until Phase 3 is merged) confirms it end to end.
- Code signing stays a backlog item (`MASTERPLAN.md` section 12, Later versions). Adding it later changes `mac.identity`, enables macOS auto-update and needs signing secrets in the release jobs only.
