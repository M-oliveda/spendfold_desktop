import {
  eventMethodName,
  IPC_CHANNELS,
  IPC_EVENTS,
  PRINT_VIEW_CHANNELS,
  splitChannel,
} from "../shared/ipc/channels.ts";

import type { SpendfoldApi, SpendfoldPrintApi } from "../shared/ipc/api.ts";

/** Sends one request to main: `ipcRenderer.invoke`, injected for tests. */
export type InvokeTransport = (
  channel: string,
  input: unknown
) => Promise<unknown>;

/** Listens to one event from main; returns the unsubscribe function. */
export type SubscribeTransport = (
  event: string,
  listener: (payload: unknown) => void
) => () => void;

/**
 * Builds `window.spendfold` from the contract's names (MASTERPLAN 4.2): one
 * frozen method per channel, grouped by namespace, and `on.<event>`
 * subscriptions. There is no generic `invoke(channel)`: the page can reach
 * only the channels listed here. This module imports no Zod, so the preload
 * bundle stays small; main validates everything.
 *
 * @throws Error when a channel namespace is `on`, which events use.
 */
export function createSpendfoldApi(
  invoke: InvokeTransport,
  subscribe: SubscribeTransport
): SpendfoldApi {
  const api: Record<string, Record<string, unknown>> = {};
  for (const channel of IPC_CHANNELS) {
    const { namespace, method } = splitChannel(channel);
    if (namespace === "on") {
      throw new Error(`The namespace "on" is reserved: ${channel}`);
    }
    api[namespace] ??= {};
    api[namespace][method] = (input?: unknown) => invoke(channel, input);
  }

  const on: Record<string, unknown> = {};
  for (const event of IPC_EVENTS) {
    on[eventMethodName(event)] = (listener: (payload: unknown) => void) =>
      subscribe(event, listener);
  }
  api.on = on;

  for (const group of Object.values(api)) {
    Object.freeze(group);
  }
  // Built from the same names the type is derived from (src/shared/ipc).
  return Object.freeze(api) as unknown as SpendfoldApi;
}

/**
 * Builds `window.spendfoldPrint` for the hidden print window (MASTERPLAN
 * 4.8): one frozen method per `printout:*` channel and nothing else, so
 * the print page cannot reach the main window's channels (and the router
 * refuses them from it anyway).
 */
export function createPrintApi(invoke: InvokeTransport): SpendfoldPrintApi {
  const api: Record<string, unknown> = {};
  for (const channel of PRINT_VIEW_CHANNELS) {
    api[splitChannel(channel).method] = () => invoke(channel, undefined);
  }
  // Built from the same names the type is derived from (src/shared/ipc).
  return Object.freeze(api) as unknown as SpendfoldPrintApi;
}
