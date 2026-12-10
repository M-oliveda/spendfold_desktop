import { z } from "./zod.ts";

/** Currencies listed first in pickers, in this order (MASTERPLAN 4.7). */
export const COMMON_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CAD",
  "AUD",
  "CHF",
  "MXN",
  "BRL",
  "ARS",
  "CLP",
  "COP",
] as const;

/**
 * Orders ISO 4217 codes for display: the common currencies first, in their
 * fixed order, then every other code alphabetically. Common codes the
 * runtime does not support are left out.
 *
 * @param supported - The runtime's codes, `Intl.supportedValuesOf("currency")`.
 */
export function orderCurrencies(
  supported: readonly string[]
): readonly string[] {
  const available = new Set(supported);
  const common: readonly string[] = COMMON_CURRENCIES.filter((code) =>
    available.has(code)
  );
  const commonSet = new Set(common);
  const rest = [...available]
    .filter((code) => !commonSet.has(code))
    .sort((a, b) => a.localeCompare(b, "en"));
  return Object.freeze([...common, ...rest]);
}

/** Every supported ISO 4217 code, common ones first. */
export const CURRENCIES: readonly string[] = orderCurrencies(
  Intl.supportedValuesOf("currency")
);

const CURRENCY_SET: ReadonlySet<string> = new Set(CURRENCIES);

/** Validates an ISO 4217 code the runtime supports, such as `USD`. */
export const currencySchema = z
  .string()
  .refine((code) => CURRENCY_SET.has(code), {
    error: "Unsupported currency",
  });
