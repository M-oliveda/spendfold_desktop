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
