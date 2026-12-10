import { SUPPORTED_LANGUAGES } from "../i18n/config.ts";
import { z } from "../zod.ts";

/** Build environments (MASTERPLAN 10.1). */
export const APP_ENVS = [
  "local",
  "preview",
  "development",
  "staging",
  "production",
] as const;

/** A build environment. */
export type AppEnv = (typeof APP_ENVS)[number];

/** Validates a build environment. */
export const appEnvSchema = z.enum(APP_ENVS);

/** Operating systems Spendfold runs on (D3). */
export const PLATFORMS = ["darwin", "linux", "win32"] as const;

/** Validates a UI language. */
export const languageSchema = z.enum(SUPPORTED_LANGUAGES);

/** What the renderer needs to know about the running app (`app:getInfo`). */
export const appInfoSchema = z.strictObject({
  version: z.string().min(1),
  env: appEnvSchema,
  platform: z.enum(PLATFORMS),
  /** The UI language: the saved preference, else the OS language. */
  language: languageSchema,
  /** The OS regional format for dates and numbers (D13), a BCP 47 tag. */
  regionalLocale: z.string().min(1),
});

/** What the renderer needs to know about the running app. */
export type AppInfo = z.infer<typeof appInfoSchema>;
