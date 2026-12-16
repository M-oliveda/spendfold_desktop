/**
 * Channel and event names, kept apart from the contract's Zod schemas so the
 * preload bundle does not include Zod. `contract.ts` must declare exactly
 * these names (a test checks both directions).
 *
 * Names are `<namespace>:<method>`. The preload exposes a channel as
 * `window.spendfold.<namespace>.<method>(input)`.
 */
export const IPC_CHANNELS = [
  "app:getInfo",
  "log:write",
  "preferences:get",
  "preferences:update",
  "session:getState",
  "session:touch",
  "setup:prepare",
  "setup:complete",
  "auth:signIn",
  "auth:recover",
  "auth:changePassword",
  "auth:lock",
  "users:list",
  "users:create",
  "users:update",
  "users:setActive",
  "users:resetPassword",
  "users:regenerateRecoveryKey",
  "families:list",
  "families:options",
  "families:create",
  "families:update",
  "families:delete",
  "families:exportCsv",
  "classes:list",
  "classes:options",
  "classes:create",
  "classes:update",
  "classes:delete",
  "classes:exportCsv",
  "expenses:list",
  "expenses:get",
  "expenses:create",
  "expenses:update",
  "expenses:delete",
  "expenses:exportCsv",
  "attachments:get",
  "attachments:saveCopy",
  "settings:get",
  "settings:update",
  "settings:openDataFolder",
  "audit:list",
  "audit:exportCsv",
  "backup:export",
  "backup:inspect",
  "backup:import",
  "backup:discard",
  "clipboard:writeRecoveryKey",
  "dashboard:get",
  "reports:get",
  "reports:exportCsv",
  "print:expenses",
  "print:report",
] as const;

/** A request channel of the main window (renderer → main, with a reply). */
export type IpcChannel = (typeof IPC_CHANNELS)[number];

/**
 * The channels of the hidden print window (MASTERPLAN 4.8), which has its
 * own preload (`window.spendfoldPrint`). The router accepts them only from
 * the print window, and the main window's channels only from the main
 * window (owner decision, Phase 8, ADR 0006).
 */
export const PRINT_VIEW_CHANNELS = [
  "printout:getModel",
  "printout:rendered",
] as const;

/** A request channel of the print window. */
export type PrintViewChannel = (typeof PRINT_VIEW_CHANNELS)[number];

/** Every request channel the router serves. */
export const CONTRACT_CHANNELS = [...IPC_CHANNELS, ...PRINT_VIEW_CHANNELS];

/** Every request channel the router serves. */
export type ContractChannel = IpcChannel | PrintViewChannel;

/**
 * One-way event names (main → renderer). The preload exposes an event as
 * `window.spendfold.on.<namespace><Method>(listener)`.
 */
export const IPC_EVENTS = [
  "session:locked",
  "preferences:changed",
  "menu:command",
] as const;

/** A one-way event (main → renderer). */
export type IpcEvent = (typeof IPC_EVENTS)[number];

/** The namespace of a channel or event name. */
export type NamespaceOf<Name extends string> =
  Name extends `${infer Space}:${string}` ? Space : never;

/** The method of a channel or event name. */
export type MethodOf<Name extends string> =
  Name extends `${string}:${infer Method}` ? Method : never;

/** The listener name of an event: `session:locked` → `sessionLocked`. */
export type EventMethodOf<Name extends string> =
  `${NamespaceOf<Name>}${Capitalize<MethodOf<Name>>}`;

/** The two parts of a name, `[namespace, method]`. */
export interface IChannelParts {
  readonly namespace: string;
  readonly method: string;
}

/**
 * Splits `<namespace>:<method>`.
 *
 * @throws Error when the name does not have exactly one `:` with text on
 *   both sides; names are constants, so this is a programming error.
 */
export function splitChannel(name: string): IChannelParts {
  const parts = name.split(":");
  const [namespace, method] = parts;
  if (
    parts.length !== 2 ||
    namespace === undefined ||
    method === undefined ||
    namespace === "" ||
    method === ""
  ) {
    throw new Error(`Malformed IPC name: ${name}`);
  }
  return { namespace, method };
}

/** The listener name of an event: `session:locked` → `sessionLocked`. */
export function eventMethodName(name: string): string {
  const { namespace, method } = splitChannel(name);
  return `${namespace}${method.charAt(0).toUpperCase()}${method.slice(1)}`;
}
