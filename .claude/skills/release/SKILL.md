---
name: release
description: Walk the owner through a release (release/x.y.z branch, version bump, staging release candidates, pull request to main, production release, back-merge into develop) and stop before every Git write for explicit approval.
argument-hint: "<x.y.z>"
arguments: version
disable-model-invocation: true
---

Prepare release `$version` following `MASTERPLAN.md` 10.4 and `AGENTS.md` Mandatory Rule 1. The human-readable steps and what each workflow does are in `docs/runbooks/release.md`; installers are built once per CI run and the release workflows publish those same files (ADR 0007). **Every Git write (branch push, commit, pull request, merge) needs the owner's explicit approval for that specific action in this conversation.** Approval of one step is not approval of the next. Show what will happen (branch, files, message or PR title and body) and wait. Never create tags or GitHub releases: `release-rc.yml` creates `v$version-rc.<n>` and `release.yml` creates `v$version`. Never force-push, skip hooks or commit unsigned.

1. **Check the inputs (read-only).**
   - `.github/workflows/release-rc.yml` and `release.yml` exist (they arrive in Phase 3). If they do not, stop: there is no release pipeline yet.
   - `$version` is `MAJOR.MINOR.PATCH`, greater than `package.json`'s version, and `git ls-remote --tags origin "refs/tags/v$version"` finds nothing.
   - `git status` is clean, and `develop` is up to date with `origin/develop` (`git fetch`, then compare).
2. **Branch.** Propose `git switch -c release/$version develop`. Creating a local branch is not a Git write, but say what you are doing.
3. **Bump.** Run `docker compose run --rm dev npm version $version --no-git-tag-version` (changes `package.json` and `package-lock.json` only). Update `MASTERPLAN.md` section 12 and the README status if this release closes a phase.
4. **Verify.** Run the `verify` skill (`npm run verify` in the container) and the Linux end-to-end tests. On the owner's Mac, also run `npm run build && npm run test:e2e` (D35). Stop on any failure.
5. **Commit (approval).** Show the files and the message `:bookmark: Release $version`. Wait for approval, then commit (signed; if signing fails, stop and tell the owner).
6. **Push (approval).** Show `git push -u origin release/$version`. Pushing a `release/**` branch makes CI build the staging installers and publish the pre-release `v$version-rc.<n>` (section 10.1). After approval, push and ask the owner to install and accept the release candidate on all three operating systems; fixes go to this branch and produce a new `-rc.<n>`.
7. **Pull request to main (approval).** Draft the title `Release $version` and a body that follows `.github/PULL_REQUEST_TEMPLATE.md` and lists what was verified and on which OS. Show it and wait for approval before `gh pr create --base main --head release/$version`.
8. **Production.** The owner merges. Follow the run (`gh run watch` is read-only): `release.yml` packages every OS and publishes `v$version` as the latest release. If the release is bad, point the owner to `docs/runbooks/rollback.md` (section 10.4: mark it as a pre-release and ship `$version`+1; migrations are never rolled back in place).
9. **Back-merge (approval).** Draft a pull request from `main` into `develop` and wait for approval before creating it.

After each step, say what happened and what the next step needs from the owner.
