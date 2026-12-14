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
  /** The sidebar is collapsed to icons (MASTERPLAN 4.6). */
  sidebarCollapsed: z.boolean().default(false),
  window: windowStateSchema.optional(),
});

/** The app-wide preferences. */
export type Preferences = z.infer<typeof preferencesSchema>;

/** Validates a color theme. */
export const themeSchema = z.enum(THEMES);

/**
 * The preferences the renderer reads (`preferences:get`) and is told about
 * (`preferences:changed`). The language is always resolved: the saved one,
 * else the OS language, else English. Window bounds and the update switch
 * stay in main.
 */
export const uiPreferencesSchema = z.strictObject({
  theme: themeSchema,
  language: languageSchema,
  sidebarCollapsed: z.boolean(),
});

/** The preferences the renderer reads. */
export type UiPreferences = z.infer<typeof uiPreferencesSchema>;

/**
 * A change to the renderer-facing preferences (`preferences:update`): one or
 * more fields, nothing else.
 */
export const preferencesUpdateSchema = uiPreferencesSchema
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, {
    error: "Nothing to update",
  });

/** A change to the renderer-facing preferences. */
export type PreferencesUpdate = z.infer<typeof preferencesUpdateSchema>;
