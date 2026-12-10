## Summary

<!-- What changed and why, in one or two sentences. -->

## MASTERPLAN task

<!-- The section 12 phase and task(s) this closes, and any decision (D*), deviation (V*) or open item (O*) it touches. -->

## Verification

<!-- Each check, where it ran (container or host, and which OS) and its result. Tick only what was actually run. -->

- [ ] `npm run verify` passes in the container, with 100% coverage; new behavior has tests
- [ ] End-to-end tests pass on Linux (`docker compose --profile e2e run --rm e2e`), and on Windows and macOS when platform code changed (when screens, IPC channels, locales or `e2e/` changed). CI skips macOS on pull requests, so run `npm run test:e2e` on a Mac
- [ ] `npm run package` and the packaged smoke test pass on the host (when packaging, native modules, Fuses or the updater changed)
- [ ] UI checked keyboard-only, with reduced motion, in both themes, in all four locales, and at 1024 × 700, 1440 and 1920 px wide
- [ ] `reuse lint` passes (when files were added, moved or relicensed)

## Hygiene

- [ ] No secrets, `.env` content, user data, `console.log` or stray artifacts
- [ ] New or changed Spanish, French and Portuguese text flagged in `locales/REVIEW.md`
- [ ] `MASTERPLAN.md` section 12 boxes and the README updated (when status, commands, environment variables or decisions changed)
- [ ] `REUSE.toml` and `THIRD_PARTY_NOTICES.md` updated (when paths or dependencies changed)
- [ ] Labelled for the release notes (`feature`, `fix`, `security`, `accessibility`, `docs`, `ci` or `dependencies`)
