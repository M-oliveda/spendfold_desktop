import { ipcEvents } from "../../shared/ipc/contract.ts";

import type { IpcEvent } from "../../shared/ipc/channels.ts";
import type { EventPayload } from "../../shared/ipc/contract.ts";

/** The part of Electron's `WebContents` the emitter uses. */
export interface IEventTarget {
  send: (channel: string, payload: unknown) => void;
  isDestroyed: () => boolean;
}

/** Sends one-way contract events to the renderer (main → renderer). */
export interface IEventEmitter {
  emit: <E extends IpcEvent>(event: E, payload: EventPayload<E>) => void;
}

/**
 * Creates the emitter for the main window. Only contract events can be sent,
 * and every payload is validated first, so main can never push data the
 * renderer does not expect. Events to a missing or closed window are
 * dropped.
 */
export function createEventEmitter(
  getTarget: () => IEventTarget | undefined
): IEventEmitter {
  return {
    emit: (event, payload) => {
      const target = getTarget();
      if (target === undefined || target.isDestroyed()) {
        return;
      }
      const checked = ipcEvents[event].payload.safeParse(payload);
      if (!checked.success) {
        throw checked.error;
      }
      target.send(event, checked.data);
    },
  };
}
