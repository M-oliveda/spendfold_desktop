import { z } from "../zod.ts";
import { languageSchema } from "./app.ts";

/** Color themes (F6). */
export const THEMES = ["light", "dark", "system"] as const;

/** A color theme. */
export type Theme = (typeof THEMES)[number];

/** The main window's last position and size, in screen pixels. */
export const windowStateSchema = z.strictObject({
  x: z.int(),
  y: z.int(),
  width: z.int().positive(),
  height: z.int().positive(),
  maximized: z.boolean(),
});

/** The main window's last position and size. */
export type WindowState = z.infer<typeof windowStateSchema>;

/**
 * `preferences.json` (MASTERPLAN 4.4): non-sensitive, app-wide settings that
 * are read before unlock, so the lock screen is already translated and
 * themed. Unknown keys are dropped on read rather than rejected, so an older
 * app can open a file a newer one wrote.
 */
export const preferencesSchema = z.object({
  /** Absent until the user picks one; the OS language applies until then. */
  language: languageSchema.optional(),
  theme: z.enum(THEMES).default("system"),
  /** Check for updates at startup (MASTERPLAN 2.4, 4.12); Settings in Phase 9. */
  updateCheck: z.boolean().default(true),
  window: windowStateSchema.optional(),
});

/** The app-wide preferences. */
export type Preferences = z.infer<typeof preferencesSchema>;
