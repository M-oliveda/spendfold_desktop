import type {
  ContractChannel,
  EventMethodOf,
  IpcChannel,
  IpcEvent,
  MethodOf,
  NamespaceOf,
  PrintViewChannel,
} from "./channels.ts";
import type { ChannelInput, ChannelOutput, EventPayload } from "./contract.ts";
import type { Result } from "./envelope.ts";

/** Calls one channel. Channels without input take no argument. */
export type InvokeFunction<C extends ContractChannel> = [
  ChannelInput<C>,
] extends [undefined]
  ? () => Promise<Result<ChannelOutput<C>>>
  : (input: ChannelInput<C>) => Promise<Result<ChannelOutput<C>>>;

/** Subscribes to one event; the returned function unsubscribes. */
export type SubscribeFunction<E extends IpcEvent> = (
  listener: (payload: EventPayload<E>) => void
) => () => void;

/** The channels of one namespace, by method name. */
export type NamespaceApi<
  Space extends string,
  Channel extends ContractChannel = IpcChannel,
> = {
  readonly [
    C in Channel as NamespaceOf<C> extends Space ? MethodOf<C> : never
  ]: InvokeFunction<C>;
};

/** Every event subscription, by listener name (`sessionLocked`). */
export type EventsApi = {
  readonly [E in IpcEvent as EventMethodOf<E>]: SubscribeFunction<E>;
};

/**
 * `window.spendfold`: one method per contract channel, grouped by
 * namespace, plus `on` for events. There is no generic `invoke(channel)`.
 */
export type SpendfoldApi = {
  readonly [Space in NamespaceOf<IpcChannel>]: NamespaceApi<Space>;
} & { readonly on: EventsApi };

/**
 * `window.spendfoldPrint`, the print window's API (MASTERPLAN 4.8): only
 * the `printout:*` channels, by method name.
 */
export type SpendfoldPrintApi = NamespaceApi<"printout", PrintViewChannel>;
