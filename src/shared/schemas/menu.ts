import { NAV_ROUTE_IDS } from "../navigation.ts";
import { z } from "../zod.ts";

/**
 * What the native application menu asks the renderer to do (`menu:command`).
 * The menu owns the keyboard shortcuts (accelerators), so each shortcut has
 * one handler only. Theme and language changes do not pass through here:
 * main applies them and sends `preferences:changed`.
 */
export const menuCommandSchema = z.discriminatedUnion("command", [
  z.strictObject({ command: z.literal("openCommandPalette") }),
  z.strictObject({ command: z.literal("toggleSidebar") }),
  /** Opens the Expenses screen's side sheet for a new expense. */
  z.strictObject({ command: z.literal("newExpense") }),
  /** Opens the print options of the screen shown, if it prints. */
  z.strictObject({ command: z.literal("print") }),
  /**
   * Opens the help center: in the shell when signed in, else the help
   * that needs no account (lock and setup screens).
   */
  z.strictObject({ command: z.literal("openHelp") }),
  z.strictObject({
    command: z.literal("navigate"),
    route: z.enum(NAV_ROUTE_IDS),
  }),
]);

/** A command from the native menu. */
export type MenuCommand = z.infer<typeof menuCommandSchema>;
