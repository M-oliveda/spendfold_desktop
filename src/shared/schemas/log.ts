import { z } from "../zod.ts";

/** Levels the renderer may log at (MASTERPLAN 4.11). */
export const LOG_LEVELS = ["error", "warn", "info", "debug"] as const;

/** A log level. */
export type LogLevel = (typeof LOG_LEVELS)[number];

/** Longest message the renderer may send; longer ones are rejected. */
export const LOG_MESSAGE_MAX_LENGTH = 1000;

const contextValueSchema = z.union([
  z.string().max(500),
  z.number(),
  z.boolean(),
  z.null(),
]);

/**
 * A renderer log entry (`log:write`). Context is a small flat map of
 * primitives, so a component cannot dump an object (and the data in it) into
 * the log. The main process still redacts forbidden keys.
 */
export const logWriteSchema = z.strictObject({
  level: z.enum(LOG_LEVELS),
  message: z.string().min(1).max(LOG_MESSAGE_MAX_LENGTH),
  context: z
    .record(z.string().min(1).max(64), contextValueSchema)
    .refine((context) => Object.keys(context).length <= 20, {
      error: "Too many context keys",
    })
    .optional(),
});

/** A renderer log entry. */
export type LogWrite = z.infer<typeof logWriteSchema>;

/** Whether main kept the entry; `false` when the rate limit dropped it. */
export const logWriteResultSchema = z.strictObject({
  accepted: z.boolean(),
});

/** Whether main kept a renderer log entry. */
export type LogWriteResult = z.infer<typeof logWriteResultSchema>;
