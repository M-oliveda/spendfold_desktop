import { vi } from "vitest";

import type { SpendfoldApi } from "@shared/ipc/api.ts";
import type { EventPayload } from "@shared/ipc/contract.ts";
import type { AppInfo } from "@shared/schemas/app.ts";
import type { UiPreferences } from "@shared/schemas/preferences.ts";

/** App info used by renderer tests. */
export const TEST_APP_INFO: AppInfo = {
  version: "0.1.0",
  env: "local",
  platform: "linux",
  language: "en",
  regionalLocale: "en-US",
};

/** Preferences used by renderer tests. */
export const TEST_PREFERENCES: UiPreferences = {
  theme: "system",
  language: "en",
  sidebarCollapsed: false,
};

/** A fake `window.spendfold` whose events tests can fire. */
export interface IFakeApi {
  readonly api: SpendfoldApi;
  /** Calls every `on.preferencesChanged` listener. */
  readonly emitPreferences: (
    payload: EventPayload<"preferences:changed">
  ) => void;
  /** Calls every `on.menuCommand` listener. */
  readonly emitMenuCommand: (payload: EventPayload<"menu:command">) => void;
  /** The current preferences, as main would keep them. */
  readonly preferences: () => UiPreferences;
}

function listeners<T>(): {
  subscribe: (listener: (payload: T) => void) => () => void;
  emit: (payload: T) => void;
} {
  const set = new Set<(payload: T) => void>();
  return {
    subscribe: (listener) => {
      set.add(listener);
      return () => {
        set.delete(listener);
      };
    },
    emit: (payload) => {
      for (const listener of set) {
        listener(payload);
      }
    },
  };
}

/**
 * Builds a fake API at the `window.spendfold` boundary (AGENTS.md "Testing
 * rules"). `preferences.update` merges like main and answers with the result.
 */
export function createFakeApi(
  overrides: {
    readonly appInfo?: AppInfo;
    readonly preferences?: UiPreferences;
  } = {}
): IFakeApi {
  let current = overrides.preferences ?? TEST_PREFERENCES;
  const preferencesChanged = listeners<UiPreferences>();
  const menuCommand = listeners<EventPayload<"menu:command">>();
  const api: SpendfoldApi = {
    app: {
      getInfo: vi.fn(() =>
        Promise.resolve({
          ok: true as const,
          data: overrides.appInfo ?? TEST_APP_INFO,
        })
      ),
    },
    log: {
      write: vi.fn(() =>
        Promise.resolve({ ok: true as const, data: { accepted: true } })
      ),
    },
    preferences: {
      get: vi.fn(() => Promise.resolve({ ok: true as const, data: current })),
      update: vi.fn((patch) => {
        current = { ...current, ...patch } as UiPreferences;
        return Promise.resolve({ ok: true as const, data: current });
      }),
    },
    on: {
      sessionLocked: vi.fn(() => () => undefined),
      preferencesChanged: vi.fn(preferencesChanged.subscribe),
      menuCommand: vi.fn(menuCommand.subscribe),
    },
  };
  return {
    api,
    emitPreferences: preferencesChanged.emit,
    emitMenuCommand: menuCommand.emit,
    preferences: () => current,
  };
}

/** Installs a fake API as `window.spendfold` and returns it. */
export function stubSpendfold(
  overrides: Parameters<typeof createFakeApi>[0] = {}
): IFakeApi {
  const fake = createFakeApi(overrides);
  vi.stubGlobal("spendfold", fake.api);
  return fake;
}

/** A `matchMedia` stub for `prefers-color-scheme`, with a way to flip it. */
export function stubColorScheme(dark: boolean): (next: boolean) => void {
  let matches = dark;
  const changeListeners = new Set<() => void>();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      get matches() {
        return query.includes("dark") ? matches : !matches;
      },
      media: query,
      addEventListener: (_type: string, listener: () => void) => {
        changeListeners.add(listener);
      },
      removeEventListener: (_type: string, listener: () => void) => {
        changeListeners.delete(listener);
      },
    }))
  );
  return (next) => {
    matches = next;
    for (const listener of changeListeners) {
      listener();
    }
  };
}
