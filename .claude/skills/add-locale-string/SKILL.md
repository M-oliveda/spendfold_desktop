---
name: add-locale-string
description: Add or change a user-facing message key in all four locales (en, es, fr, pt) under locales/, and flag the new text for the owner's review in locales/REVIEW.md. Use whenever the renderer or the main process needs new text (screens, menus, dialogs, reports, error messages) or existing text changes.
argument-hint: "<namespace:key.path> <English text>"
arguments: key text
---

Add the message `$key` with the English text `$text` to every locale. Every user-facing string goes through i18next, in the renderer and in main (`AGENTS.md`, "i18n"); a locale is never missing or empty.

1. **Find the file.** `$key` is `<namespace>:<path>`. The namespaces are `common` (shared words), `app` (screens, menus, dialogs), `errors` (one message per `SPF-nxxx` code, keyed by the code) and `help` (help center). The files are `locales/{en,es,fr,pt}/<namespace>.json`. A new namespace must also be added to `NAMESPACES` in `src/shared/i18n/config.ts` and to the imports in `src/shared/i18n/resources.ts`.
2. **Read the neighbours first.** Reuse an existing key when one already says the same thing, and follow the surrounding naming and nesting. Values use i18next interpolation (`{{name}}`). Never write numbers, amounts or dates into the text: they are formatted with `Intl` (D12, D13) and passed in. Plurals use i18next suffixes (`_one`, `_other`, and `_many` where the language has it); `check:locales` compares keys without these suffixes.
3. **Write all four locales in the same position** of each file:
   - `en`: the source text, `$text`.
   - `es`: neutral Latin American Spanish.
   - `fr`: simple, standard French.
   - `pt`: Brazilian Portuguese.

   Keep the placeholders and their names identical in every locale. A new error code also needs its help entry (MASTERPLAN 4.9) once the help center exists.

4. **Record the review.** In `locales/REVIEW.md`, set the changed locales back to "Pending review" and add a dated line naming the key.
5. **Check.** Run `docker compose run --rm dev npm run check:locales`, then the translation tests: `docker compose run --rm dev npx vitest run src/shared/i18n`.

Report the key, the four texts, and the files changed. Say plainly that the `es`, `fr` and `pt` text is a draft pending the owner's approval.
