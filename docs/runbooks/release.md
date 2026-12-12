# Release Spendfold

How a version goes from `develop` to users (MASTERPLAN 10.4, ADR 0007). The owner starts it; an assistant follows the `release` skill (`/release <x.y.z>`), which stops before every Git write for approval. Nobody creates tags or GitHub releases by hand: `release-rc.yml` and `release.yml` do.

## What CI does

Every push and pull request runs `ci.yml`. Its `profile` job picks the environment and version, and the `package` jobs build the installers once, check them (seed check, packaged smoke test) and upload them as `installers-<target>` artifacts. After `CI passed`:

| Push to         | Workflow              | Result                                                                   |
| --------------- | --------------------- | ------------------------------------------------------------------------ |
| a pull request  | `build-artifacts.yml` | Preview `X.Y.Z-pr.<n>.<run>`: artifacts for 14 days, a comment on the PR |
| `develop`       | `build-artifacts.yml` | Development `X.Y.Z-dev.<run>`: artifacts for 30 days                     |
| `release/x.y.z` | `release-rc.yml`      | Pre-release `vX.Y.Z-rc.<n>` (`<n>` counts up per push)                   |
| `main`          | `release.yml`         | Release `vX.Y.Z`, marked latest, with generated notes                    |

The release workflows also wait for both macOS packaging jobs, refuse an existing tag (and, for `main`, a version that is not `MAJOR.MINOR.PATCH`), check that all four targets uploaded their installers and update metadata, merge the macOS metadata, write `SHA256SUMS.txt`, and create the release as a draft before publishing it, so updaters never see a half-uploaded release.

## Steps

1. **Branch:** `release/x.y.z` from an up-to-date `develop`.
2. **Bump:** `docker compose run --rm dev npm version x.y.z --no-git-tag-version` (changes `package.json` and `package-lock.json`). Update `MASTERPLAN.md` and the README if the release closes a phase.
3. **Verify locally:** `npm run verify` and the Linux end-to-end tests in Docker; on a Mac, `npm run build && npm run test:e2e` (D35) and `npm run package` plus `npm run smoke:packaged -- "release/mac-arm64/Spendfold.app"`.
4. **Commit and push** the branch (each with approval). CI publishes `vx.y.z-rc.1`.
5. **Test the release candidate** on Windows, macOS (both architectures if possible) and Linux: install it ([install-unsigned-builds.md](install-unsigned-builds.md)), run through the main flows, and check that an earlier rc offers the new one as an update. Fixes go to the release branch; each push publishes the next `-rc.<n>`.
6. **Pull request** `release/x.y.z` → `main` (approval), following `.github/PULL_REQUEST_TEMPLATE.md`. The owner merges.
7. **Production:** `release.yml` publishes `vx.y.z`. Check the release page: every installer, the three `latest*.yml` files and `SHA256SUMS.txt`.
8. **Back-merge** `main` into `develop` with a pull request (approval).

If the release is bad, follow [rollback.md](rollback.md).
