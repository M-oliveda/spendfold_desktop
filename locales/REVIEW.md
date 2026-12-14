# Translation review

Native-speaker review status of the text in `locales/{locale}/` (MASTERPLAN 4.9). English is the source. Spanish, French and Portuguese are reviewed by the owner.

| Locale | Files                                                 | Status                            | Reviewer | Date |
| ------ | ----------------------------------------------------- | --------------------------------- | -------- | ---- |
| `en`   | `common.json`, `app.json`, `errors.json`, `help.json` | Source text, pending owner review | –        | –    |
| `es`   | `common.json`, `app.json`, `errors.json`, `help.json` | Pending review                    | –        | –    |
| `fr`   | `common.json`, `app.json`, `errors.json`, `help.json` | Pending review                    | –        | –    |
| `pt`   | `common.json`, `app.json`, `errors.json`, `help.json` | Pending review                    | –        | –    |

When a file is added or its text changes, set its locale back to "Pending review" until the owner approves it again.

## History

- Phase 2 (2026-12-10) created the four locales: `common.appName`, `app.author` (D2), the messages for every error code defined so far plus `errors.unknown` (the fallback for a code with no message), and `help.title`.
- Phase 2 spike (2026-12-10) added the storage error messages `errors.SPF-1001` to `errors.SPF-1005` in all four locales.
- Phase 3 (2026-12-12) added the update dialogs `app.updater.*` (available, later, downloaded) in all four locales; `es`, `fr` and `pt` are drafts pending the owner's review.
- Phase 4 (2026-12-14) added the shell texts in all four locales: `common.nav.*`, `common.navGroup.help`, `common.theme.*`, `common.language.*` (language names are endonyms, the same in every locale), and `app.menu.*` (native menu), `app.unsaved.*`, `app.shell.*` (including `app.shell.notifications`, the toast region), `app.palette.*`, `app.dashboard.placeholder`, `app.about.*`, `app.notFound.*`, `app.crash.*`; `es`, `fr` and `pt` are drafts pending the owner's review.
