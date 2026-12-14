import { appInfoSchema } from "../schemas/app.ts";
import { logWriteResultSchema, logWriteSchema } from "../schemas/log.ts";
import { menuCommandSchema } from "../schemas/menu.ts";
import {
  preferencesUpdateSchema,
  uiPreferencesSchema,
} from "../schemas/preferences.ts";
import { z } from "../zod.ts";

import type { Role } from "../roles.ts";
import type { IpcChannel, IpcEvent } from "./channels.ts";

/**
 * Who may call a channel: `PUBLIC` works while the session is locked (app
 * info, logging, sign-in); a role requires an unlocked session with at least
 * that role (MASTERPLAN 4.5). Roles never come from the renderer.
 */
export type Access = "PUBLIC" | Role;

/** One request channel: what it accepts, what it returns, who may call it. */
export interface IChannelSpec {
  readonly input: z.ZodType;
  readonly output: z.ZodType;
  readonly access: Access;
}

/** One one-way event: what it carries. */
export interface IEventSpec {
  readonly payload: z.ZodType;
}

/**
 * Every IPC channel (MASTERPLAN 4.2, ADR 0006). The main router, the
 * preload API and the renderer client all derive from this object, so a
 * channel cannot exist in one layer only. Channels without input take
 * `z.undefined()`.
 */
export const ipcContract = {
  "app:getInfo": {
    input: z.undefined(),
    output: appInfoSchema,
    access: "PUBLIC",
  },
  "log:write": {
    input: logWriteSchema,
    output: logWriteResultSchema,
    access: "PUBLIC",
  },
  // Theme, language and sidebar are app-wide and needed before sign-in
  // (setup wizard, lock screen), so they are PUBLIC (owner decision, Phase 4).
  "preferences:get": {
    input: z.undefined(),
    output: uiPreferencesSchema,
    access: "PUBLIC",
  },
  "preferences:update": {
    input: preferencesUpdateSchema,
    output: uiPreferencesSchema,
    access: "PUBLIC",
  },
} as const satisfies Readonly<Record<IpcChannel, IChannelSpec>>;

/** Every one-way event (main → renderer). */
export const ipcEvents = {
  "session:locked": { payload: z.undefined() },
  /** Sent after every change, whether the page or the native menu made it. */
  "preferences:changed": { payload: uiPreferencesSchema },
  "menu:command": { payload: menuCommandSchema },
} as const satisfies Readonly<Record<IpcEvent, IEventSpec>>;

/** The contract's type. */
export type IpcContract = typeof ipcContract;

/** What the renderer sends on a channel (before parsing and defaults). */
export type ChannelInput<C extends IpcChannel> = z.input<
  IpcContract[C]["input"]
>;

/** What a channel's service returns, after validation. */
export type ChannelOutput<C extends IpcChannel> = z.output<
  IpcContract[C]["output"]
>;

/** What an event carries. */
export type EventPayload<E extends IpcEvent> = z.output<
  (typeof ipcEvents)[E]["payload"]
>;
