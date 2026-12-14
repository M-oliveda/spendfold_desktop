import { currencySchema } from "../currencies.ts";
import { z } from "../zod.ts";

// App-wide settings (MASTERPLAN 4.3 `settings`). Phase 7 reads the currency
// for money fields; Phase 9's Settings screen extends this and adds
// `settings:update` (owner decision, Phase 7).

/** `settings:get`: what every role may read. */
export const settingsViewSchema = z.strictObject({
  /** ISO 4217; amounts are stored in its minor unit (D12). */
  currency: currencySchema,
});

/** The settings every role may read. */
export type SettingsView = z.infer<typeof settingsViewSchema>;
