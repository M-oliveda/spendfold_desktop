import { isAbsolute } from "node:path";
import { parseArgs } from "node:util";

import { currencySchema } from "../../../shared/currencies.ts";
import { isoDateSchema, toLocalIsoDate } from "../../../shared/dates.ts";
import {
  newPasswordSchema,
  normalizePassword,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "../../../shared/schemas/auth.ts";
import { z } from "../../../shared/zod.ts";
import { AppError } from "../../lib/app-error.ts";

import type { IClock } from "../../lib/clock.ts";

/** What one seed run does (MASTERPLAN 8.1). */
export interface ISeedOptions {
  /** `SPENDFOLD_DATA_DIR`: the folder to seed. */
  readonly dataDir: string;
  /** `SPENDFOLD_SEED_PASSWORD`: the password of every seeded account. */
  readonly password: string;
  /** `--reset`: rebuild a folder the seed created before. */
  readonly reset: boolean;
  /** `--currency`: ISO 4217, `USD` by default. */
  readonly currency: string;
  /** `--anchor`: the dataset's "today", `YYYY-MM-DD`. */
  readonly anchor: string;
}

const optionsSchema = z.strictObject({
  dataDir: z
    .string({ error: "SPENDFOLD_DATA_DIR is required" })
    .refine(isAbsolute, {
      error: "SPENDFOLD_DATA_DIR must be an absolute path",
    }),
  // The shared password policy (O5), so every seeded account can sign in.
  password: z
    .string({ error: "SPENDFOLD_SEED_PASSWORD is required" })
    .min(1, { error: "SPENDFOLD_SEED_PASSWORD is required" })
    .refine((value) => newPasswordSchema.safeParse(value).success, {
      error: `SPENDFOLD_SEED_PASSWORD must have ${String(PASSWORD_MIN_LENGTH)} to ${String(PASSWORD_MAX_LENGTH)} characters`,
    })
    .transform(normalizePassword),
  reset: z.boolean(),
  currency: currencySchema,
  anchor: isoDateSchema,
});

function fail(problem: string): AppError {
  return new AppError("VALIDATION_FAILED", { params: { problem } });
}

/**
 * Reads the seed's options from the command line and the environment
 * (MASTERPLAN 8.1). Arguments are parsed with `node:util` `parseArgs` in
 * strict mode and validated with Zod, so an unknown option or a bad value
 * stops the seed before it touches anything.
 *
 * @throws AppError `VALIDATION_FAILED` with `params.problem`, a
 *   developer-facing English sentence. It never contains the password.
 */
export function parseSeedOptions(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  clock: IClock
): ISeedOptions {
  let values: { reset?: boolean; currency?: string; anchor?: string };
  try {
    ({ values } = parseArgs({
      args: [...argv],
      options: {
        reset: { type: "boolean" },
        currency: { type: "string" },
        anchor: { type: "string" },
      },
      strict: true,
      allowPositionals: false,
    }));
  } catch (error) {
    // parseArgs throws a TypeError naming the bad option.
    throw fail(String(Reflect.get(Object(error), "message")));
  }

  const parsed = optionsSchema.safeParse({
    dataDir: env.SPENDFOLD_DATA_DIR,
    password: env.SPENDFOLD_SEED_PASSWORD,
    reset: values.reset ?? false,
    currency: values.currency ?? "USD",
    anchor: values.anchor ?? toLocalIsoDate(clock.now()),
  });
  if (!parsed.success) {
    throw fail(
      parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")
    );
  }
  return parsed.data;
}
