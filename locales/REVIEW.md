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
- Phase 5 (2026-12-14) added the account and session texts in all four locales: the error messages `errors.SPF-1006`, `SPF-1007`, `SPF-2002`, `SPF-2003` and `SPF-3004` to `SPF-3010`; `common.nav.users`, `common.navGroup.admin`, `common.role.*`; and `app.menu.lock`, `app.validation.*`, `app.incomplete.*`, `app.lock.*`, `app.account.*`, `app.recover.*`, `app.changePassword.*`, `app.recoveryKey.*`, `app.setup.*`, `app.dialog.*`, `app.userMenu.*`, `app.users.*`; `es`, `fr` and `pt` are drafts pending the owner's review.
- Phase 6 (2026-12-14) added the families and classes texts in all four locales: the error messages `errors.SPF-2004` to `SPF-2008` and `SPF-4001`; `common.nav.families`, `common.nav.classes`; `app.validation.nameTooLong`, `app.validation.descriptionTooLong`, `app.validation.chooseFamily`, and `app.table.*`, `app.csv.*`, `app.catalog.*`, `app.families.*`, `app.classes.*`; `es`, `fr` and `pt` are drafts pending the owner's review.
- Phase 7 (2026-12-14) added the attachment error messages `errors.SPF-4002` to `SPF-4005` (type not supported, too large, too many, already attached) in all four locales; `es`, `fr` and `pt` are drafts pending the owner's review.
- Phase 7 (2026-12-14) added the expenses CSV columns `app.csv.columns.date`, `class`, `amount`, `currency`, `receiptNumber`, `notes` and `attachments`, and the "Save a copy" dialog texts `app.attachments.saveTitle` and `app.attachments.fileTypes.*` in all four locales; `es`, `fr` and `pt` are drafts pending the owner's review.
- Phase 7 (2026-12-14) added the Expenses screen texts in all four locales: `common.nav.expenses`; `app.menu.newExpense`, `app.palette.groups.create`, `app.date.choose`, `app.expenses.*` (list, filters, period, summary, side sheet, delete, hide from print), `app.attachments.*` (panel, preview, save a copy) and the validation messages `app.validation.chooseClass`, `amountInvalid`, `amountPositive`, `dateOutOfRange`, `receiptNumberTooLong`, `notesTooLong` and `rangeReversed`; `es`, `fr` and `pt` are drafts pending the owner's review.
- Phase 8 (2026-12-15) added the dashboard, reports and printing texts in all four locales: the error messages `errors.SPF-2009` (printout too large), `SPF-4006` (print failed) and `SPF-4007` (another printout running); `common.nav.reports`; `app.menu.print`, `app.dashboard.*` (replacing `app.dashboard.placeholder`), `app.reports.*`, `app.print.*` (buttons, orientation dialog and the printout's headings, period, filters and hidden-rows note), `app.chart.value`, `app.csv.columns.month`, `count` and `share`, and `app.validation.reportTooManyMonths`; `es`, `fr` and `pt` are drafts pending the owner's review.
