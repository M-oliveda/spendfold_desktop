# 0004. Store money as integer minor units of one app-wide currency

- Status: proposed
- Date: 2026-12-14
- Source: `MASTERPLAN.md` D12, deviation V7, sections 2.4 and 4.7; Phase 7

## Context

SaGip stored amounts as `REAL` and computed its minimum wrongly (Appendix A). Binary floating point cannot represent most decimal amounts (`0.1 + 0.2 ≠ 0.3`), so sums drift and comparisons fail. The owner first answered "float" (V7) and then approved integers. Spendfold has one currency for the whole app (D12), chosen at setup.

The options were: `REAL`; decimal strings; a decimal library; or integers in the currency's minor unit (cents for USD, yen for JPY), parsed and formatted as text.

## Decision

- `expenses.amount_minor` is an `INTEGER` in the minor unit of the app-wide currency, from 1 to 10¹⁵ (a `CHECK`, and `MAX_AMOUNT_MINOR` in `src/shared/money.ts`). 10¹⁵ is below 2⁵³, so every single amount is an exact JavaScript number.
- `src/shared/money.ts` is the only code that converts:
  - `toMinor(text, currency, locale)` reads what the user typed in the OS regional format (D13). It works character by character on strings and BigInt, never on floats. The locale's decimal and group separators and digits come from `Intl.NumberFormat#formatToParts`, and look-alike group separators are accepted: any space, either apostrophe. Grouping must be valid (first group of 1 to 3 digits, last of 3, the ones between of 2 or 3), so `1.5` in a locale that groups with `.` is refused rather than read as 15. More decimals than the currency has are refused, never rounded.
  - `formatMoney` and `formatAmount` pass a decimal string to `Intl.NumberFormat#format`, which formats strings exactly (ECMA-402 `Intl.NumberFormat` v3), so even totals beyond 2⁵³ display exactly.
  - `averageMinor` divides in BigInt and rounds half to even, at display only (section 4.7).
- The number of decimals of each currency comes from `Intl` (`fractionDigits`), as section 4.7 says, not from a table in the code. A snapshot test (`src/shared/__snapshots__/money.test.ts.snap`) records every supported currency's value, so an Electron or Node upgrade whose CLDR data changes one fails CI instead of silently changing what stored amounts mean (owner decision, Phase 7).
- Totals are summed in SQL. A sum of many amounts can pass both SQLite's 64-bit integer (`SUM` then fails with "integer overflow") and 2⁵³. So the list summary adds `amount_minor / 10⁹` and `amount_minor % 10⁹` separately, combines them in main as BigInt, and sends the total over IPC as a string of digits (`expenseSummarySchema`).

## Consequences

- No floating point touches an amount between the keyboard and the database. Sums, minimums and maximums are exact.
- `Intl` follows CLDR, whose digits differ from ISO 4217 for a few currencies. On the Node 26 used by the tests, COP, HUF and IDR have 0 decimals (ISO 4217 says 2), and CLP, JPY and KRW have 0. Spendfold uses `Intl`'s values everywhere, so the renderer (Chromium's ICU) and main (Electron's Node) must agree. The snapshot catches a change in Node; an end-to-end check compares the renderer's and main's values in the real app.
- Changing the currency later would change the meaning of every stored amount, so it is allowed only while there are no expenses (section 2.4, Settings in Phase 9).
- One currency only: multi-currency with exchange rates stays in the backlog (section 12).
- Implemented in `src/shared/money.ts`, `src/shared/schemas/expense.ts` and `src/main/db/schema.ts`; tested in `src/shared/money.test.ts`.
