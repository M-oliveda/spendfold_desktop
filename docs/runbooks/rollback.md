# Roll back a bad release

There is no server to roll back: users install files from GitHub (ADR 0007). A bad release is withdrawn from the updaters and replaced by a fixed one (MASTERPLAN 10.4).

## Stop the updaters offering it

1. On the [Releases](https://github.com/M-oliveda/spendfold_desktop/releases) page, edit the bad release `vX.Y.Z` and tick **Set as a pre-release** (or run `gh release edit vX.Y.Z --prerelease --latest=false` with approval). Production builds follow GitHub's latest release and ignore pre-releases, so they stop being offered `vX.Y.Z`; the previous release becomes the latest again.
2. Do not delete the release or its tag: users who installed it need the release page, and a tag is never reused.
3. Note the problem in the release description so testers on the page see it.

A bad release candidate (`vX.Y.Z-rc.N`) needs no rollback: push the fix to the release branch, and the next `-rc.<N+1>` replaces it for rc testers.

## Ship the fix

1. Fix the defect on `hotfix/x.y.z+1` from `main` (or on the open release branch if it is not merged yet), with a test that reproduces it.
2. Release `X.Y.Z+1` through [release.md](release.md). Users who installed the bad version get the fix as a normal update (Windows and AppImage) or a notice (macOS and `.deb`).

## Data

Database migrations are forward-only and never rolled back in place (MASTERPLAN 10.4). If a release damaged data, users restore their last manual backup (Export / Import, Phase 9); import keeps the previous files as `*.previous`. Never ask a user for their data folder or database file.
