import { appEnvSchema } from "../../shared/schemas/app.ts";

import type { AppEnv } from "../../shared/schemas/app.ts";

/**
 * Validates the build environment stamped at build time (`APP_ENV`,
 * MASTERPLAN 10.3). An unset value is a local build.
 *
 * @throws Error for an unknown value: the build is misconfigured, and
 *   guessing could point a test build at the production data folder.
 */
export function parseAppEnv(value: string | undefined): AppEnv {
  if (value === undefined || value === "") {
    return "local";
  }
  const parsed = appEnvSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Unknown APP_ENV: ${value}`);
  }
  return parsed.data;
}
