import { recoveryKeySchema } from "../recovery-key.ts";
import { appInfoSchema } from "../schemas/app.ts";
import {
  attachmentContentSchema,
  attachmentIdSchema,
} from "../schemas/attachment.ts";
import {
  auditExportSchema,
  auditListQuerySchema,
  auditPageSchema,
} from "../schemas/audit.ts";
import {
  changePasswordSchema,
  recoverSchema,
  sessionLockedSchema,
  sessionStateSchema,
  sessionUserSchema,
  signInSchema,
} from "../schemas/auth.ts";
import {
  backupDiscardSchema,
  backupImportSchema,
  backupInspectResultSchema,
} from "../schemas/backup.ts";
import {
  classCreateSchema,
  classExportSchema,
  classListQuerySchema,
  classOptionsSchema,
  classPageSchema,
  classRowSchema,
  classUpdateSchema,
} from "../schemas/class.ts";
import { dashboardQuerySchema, dashboardSchema } from "../schemas/dashboard.ts";
import {
  expenseCreateSchema,
  expenseDetailSchema,
  expenseExportSchema,
  expenseIdSchema,
  expenseListQuerySchema,
  expensePageSchema,
  expenseUpdateSchema,
} from "../schemas/expense.ts";
import {
  deleteByIdSchema,
  familyCreateSchema,
  familyExportSchema,
  familyListQuerySchema,
  familyOptionsSchema,
  familyPageSchema,
  familyRowSchema,
  familyUpdateSchema,
} from "../schemas/family.ts";
import { logWriteResultSchema, logWriteSchema } from "../schemas/log.ts";
import { menuCommandSchema } from "../schemas/menu.ts";
import { exportResultSchema } from "../schemas/paging.ts";
import {
  preferencesUpdateSchema,
  uiPreferencesSchema,
} from "../schemas/preferences.ts";
import {
  printExpensesSchema,
  printModelSchema,
  printReportSchema,
  printResultSchema,
} from "../schemas/print.ts";
import { reportQuerySchema, reportSchema } from "../schemas/report.ts";
import {
  settingsUpdateSchema,
  settingsViewSchema,
} from "../schemas/settings.ts";
import { setupCompleteSchema, setupPrepareSchema } from "../schemas/setup.ts";
import {
  recoveryKeyResultSchema,
  regenerateRecoveryKeySchema,
  userCreateSchema,
  userListSchema,
  userResetPasswordSchema,
  userRowSchema,
  userSetActiveSchema,
  userUpdateSchema,
} from "../schemas/users.ts";
import { z } from "../zod.ts";

import type { Role } from "../roles.ts";
import type { ContractChannel, IpcEvent } from "./channels.ts";

/**
 * Who may call a channel: `PUBLIC` works while the session is locked (app
 * info, logging, sign-in); a role requires an unlocked session with at least
 * that role (MASTERPLAN 4.5). Roles never come from the renderer.
 */
export type Access = "PUBLIC" | Role;

/**
 * Which window may call a channel: the main window, or the hidden print
 * window (MASTERPLAN 4.8). The router checks the sender's frame against
 * that window (owner decision, Phase 8, ADR 0006).
 */
export type Sender = "main" | "print";

/** One request channel: what it accepts, what it returns, who may call it. */
export interface IChannelSpec {
  readonly input: z.ZodType;
  readonly output: z.ZodType;
  readonly access: Access;
  /** The window that may call it; the main window when left out. */
  readonly sender?: Sender;
  /**
   * Still allowed while the signed-in account must change its temporary
   * password; every other non-`PUBLIC` channel then answers
   * `PASSWORD_CHANGE_REQUIRED` (MASTERPLAN 4.5, ADR 0006).
   */
  readonly allowWhilePasswordChange?: true;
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
  // Accounts and sessions (MASTERPLAN 4.5). The lock screen and the setup
  // wizard work before sign-in, so their channels are PUBLIC; each service
  // checks the folder's state itself.
  "session:getState": {
    input: z.undefined(),
    output: sessionStateSchema,
    access: "PUBLIC",
  },
  /** Activity in the window, for auto-lock (throttled by the renderer). */
  "session:touch": {
    input: z.undefined(),
    output: z.null(),
    access: "VIEWER",
    allowWhilePasswordChange: true,
  },
  "setup:prepare": {
    input: z.undefined(),
    output: setupPrepareSchema,
    access: "PUBLIC",
  },
  "setup:complete": {
    input: setupCompleteSchema,
    output: sessionUserSchema,
    access: "PUBLIC",
  },
  "auth:signIn": {
    input: signInSchema,
    output: sessionUserSchema,
    access: "PUBLIC",
  },
  "auth:recover": {
    input: recoverSchema,
    output: sessionUserSchema,
    access: "PUBLIC",
  },
  "auth:changePassword": {
    input: changePasswordSchema,
    output: sessionUserSchema,
    access: "VIEWER",
    allowWhilePasswordChange: true,
  },
  "auth:lock": {
    input: z.undefined(),
    output: z.null(),
    access: "VIEWER",
    allowWhilePasswordChange: true,
  },
  "users:list": {
    input: z.undefined(),
    output: userListSchema,
    access: "ADMIN",
  },
  "users:create": {
    input: userCreateSchema,
    output: userRowSchema,
    access: "ADMIN",
  },
  "users:update": {
    input: userUpdateSchema,
    output: userRowSchema,
    access: "ADMIN",
  },
  "users:setActive": {
    input: userSetActiveSchema,
    output: userRowSchema,
    access: "ADMIN",
  },
  "users:resetPassword": {
    input: userResetPasswordSchema,
    output: userRowSchema,
    access: "ADMIN",
  },
  "users:regenerateRecoveryKey": {
    input: regenerateRecoveryKeySchema,
    output: recoveryKeyResultSchema,
    access: "ADMIN",
  },
  // Families and classes (MASTERPLAN 4.6): every role reads and exports,
  // editors and admins change them (MASTERPLAN 4.5).
  "families:list": {
    input: familyListQuerySchema,
    output: familyPageSchema,
    access: "VIEWER",
  },
  /** Every family's id and name, for selects and filters. */
  "families:options": {
    input: z.undefined(),
    output: familyOptionsSchema,
    access: "VIEWER",
  },
  "families:create": {
    input: familyCreateSchema,
    output: familyRowSchema,
    access: "EDITOR",
  },
  "families:update": {
    input: familyUpdateSchema,
    output: familyRowSchema,
    access: "EDITOR",
  },
  "families:delete": {
    input: deleteByIdSchema,
    output: z.null(),
    access: "EDITOR",
  },
  /** Asks where to save, then writes the CSV (MASTERPLAN 4.8). */
  "families:exportCsv": {
    input: familyExportSchema,
    output: exportResultSchema,
    access: "VIEWER",
  },
  "classes:list": {
    input: classListQuerySchema,
    output: classPageSchema,
    access: "VIEWER",
  },
  /** Every class with its family, for pickers and filters. */
  "classes:options": {
    input: z.undefined(),
    output: classOptionsSchema,
    access: "VIEWER",
  },
  "classes:create": {
    input: classCreateSchema,
    output: classRowSchema,
    access: "EDITOR",
  },
  "classes:update": {
    input: classUpdateSchema,
    output: classRowSchema,
    access: "EDITOR",
  },
  "classes:delete": {
    input: deleteByIdSchema,
    output: z.null(),
    access: "EDITOR",
  },
  "classes:exportCsv": {
    input: classExportSchema,
    output: exportResultSchema,
    access: "VIEWER",
  },
  // Expenses and attachments (MASTERPLAN 4.6 `/expenses`): every role reads,
  // previews and exports; editors and admins change them. An expense and its
  // attachments are saved together, in one transaction (MASTERPLAN 4.3).
  "expenses:list": {
    input: expenseListQuerySchema,
    output: expensePageSchema,
    access: "VIEWER",
  },
  "expenses:get": {
    input: expenseIdSchema,
    output: expenseDetailSchema,
    access: "VIEWER",
  },
  "expenses:create": {
    input: expenseCreateSchema,
    output: expenseDetailSchema,
    access: "EDITOR",
  },
  "expenses:update": {
    input: expenseUpdateSchema,
    output: expenseDetailSchema,
    access: "EDITOR",
  },
  "expenses:delete": {
    input: expenseIdSchema,
    output: z.null(),
    access: "EDITOR",
  },
  "expenses:exportCsv": {
    input: expenseExportSchema,
    output: exportResultSchema,
    access: "VIEWER",
  },
  /** The file's bytes, for the in-app preview. */
  "attachments:get": {
    input: attachmentIdSchema,
    output: attachmentContentSchema,
    access: "VIEWER",
  },
  /** Asks where to save, then main writes a copy of the file (owner decision). */
  "attachments:saveCopy": {
    input: attachmentIdSchema,
    output: exportResultSchema,
    access: "VIEWER",
  },
  // App-wide settings (MASTERPLAN 4.6 `/settings`): every role reads them,
  // only admins change them (owner decision, Phase 9).
  "settings:get": {
    input: z.undefined(),
    output: settingsViewSchema,
    access: "VIEWER",
  },
  "settings:update": {
    input: settingsUpdateSchema,
    output: settingsViewSchema,
    access: "ADMIN",
  },
  /** Shows the data folder in the system's file manager (MASTERPLAN 4.4). */
  "settings:openDataFolder": {
    input: z.undefined(),
    output: z.null(),
    access: "VIEWER",
  },
  // The audit log (F5, MASTERPLAN 4.6 `/audit`): admins only.
  "audit:list": {
    input: auditListQuerySchema,
    output: auditPageSchema,
    access: "ADMIN",
  },
  "audit:exportCsv": {
    input: auditExportSchema,
    output: exportResultSchema,
    access: "ADMIN",
  },
  // Backups (MASTERPLAN 4.10, ADR 0010): admins only. Export and inspect
  // ask for the file with the native dialogs, so they take no path.
  "backup:export": {
    input: z.undefined(),
    output: exportResultSchema,
    access: "ADMIN",
  },
  "backup:inspect": {
    input: z.undefined(),
    output: backupInspectResultSchema,
    access: "ADMIN",
  },
  "backup:import": {
    input: backupImportSchema,
    output: z.null(),
    access: "ADMIN",
  },
  "backup:discard": {
    input: backupDiscardSchema,
    output: z.null(),
    access: "ADMIN",
  },
  // The page cannot write to the clipboard: every permission is denied
  // (MASTERPLAN 4.1). Main copies only text shaped like a recovery key, for
  // the Copy button of the setup wizard and of a new recovery key.
  "clipboard:writeRecoveryKey": {
    input: recoveryKeySchema,
    output: z.null(),
    access: "PUBLIC",
  },
  // Dashboard, reports, printing and PDF (MASTERPLAN 4.6, 4.8): every role.
  "dashboard:get": {
    input: dashboardQuerySchema,
    output: dashboardSchema,
    access: "VIEWER",
  },
  "reports:get": {
    input: reportQuerySchema,
    output: reportSchema,
    access: "VIEWER",
  },
  "reports:exportCsv": {
    input: reportQuerySchema,
    output: exportResultSchema,
    access: "VIEWER",
  },
  /** Prints, or saves as PDF, the Expenses list without its hidden rows. */
  "print:expenses": {
    input: printExpensesSchema,
    output: printResultSchema,
    access: "VIEWER",
  },
  "print:report": {
    input: printReportSchema,
    output: printResultSchema,
    access: "VIEWER",
  },
  // The hidden print window's own channels: only it may call them, and
  // only while a printout is being prepared for this session.
  /** The printout the window shows. */
  "printout:getModel": {
    input: z.undefined(),
    output: printModelSchema,
    access: "VIEWER",
    sender: "print",
  },
  /** The page has laid the printout out; main may print it now. */
  "printout:rendered": {
    input: z.undefined(),
    output: z.null(),
    access: "VIEWER",
    sender: "print",
  },
} as const satisfies Readonly<Record<ContractChannel, IChannelSpec>>;

/** Every one-way event (main → renderer). */
export const ipcEvents = {
  "session:locked": { payload: sessionLockedSchema },
  /** Sent after every change, whether the page or the native menu made it. */
  "preferences:changed": { payload: uiPreferencesSchema },
  "menu:command": { payload: menuCommandSchema },
} as const satisfies Readonly<Record<IpcEvent, IEventSpec>>;

/** The contract's type. */
export type IpcContract = typeof ipcContract;

/** What the renderer sends on a channel (before parsing and defaults). */
export type ChannelInput<C extends ContractChannel> = z.input<
  IpcContract[C]["input"]
>;

/** What a channel's service returns, after validation. */
export type ChannelOutput<C extends ContractChannel> = z.output<
  IpcContract[C]["output"]
>;

/** What an event carries. */
export type EventPayload<E extends IpcEvent> = z.output<
  (typeof ipcEvents)[E]["payload"]
>;
