import { vi } from "vitest";

import { addMonths, monthKeys } from "@shared/dates.ts";
import {
  CROCKFORD_BASE32,
  formatRecoveryKey,
  RECOVERY_KEY_LENGTH,
} from "@shared/recovery-key.ts";

import type { SpendfoldApi } from "@shared/ipc/api.ts";
import type { EventPayload } from "@shared/ipc/contract.ts";
import type { AppInfo } from "@shared/schemas/app.ts";
import type { SessionState, SessionUser } from "@shared/schemas/auth.ts";
import type { Dashboard } from "@shared/schemas/dashboard.ts";
import type { PageSize } from "@shared/schemas/paging.ts";
import type { UiPreferences } from "@shared/schemas/preferences.ts";
import type { SettingsView } from "@shared/schemas/settings.ts";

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

/** Settings used by renderer tests: a new data folder's. */
export const TEST_SETTINGS: SettingsView = {
  currency: "USD",
  currencyLocked: false,
  reportTitle: "Spendfold",
  autoLockMinutes: 15,
  updateCheck: { enabled: true, activeInThisBuild: false },
  dataFolder: "/home/ana/Documents/Spendfold-local",
};

/** The account renderer tests are signed in as, unless they say otherwise. */
export const TEST_USER: SessionUser = {
  id: 1,
  username: "ana",
  displayName: "Ana Pérez",
  role: "ADMIN",
  mustChangePassword: false,
};

/** A signed-in session state for `user`. */
export function unlocked(user: Partial<SessionUser> = {}): SessionState {
  return { status: "unlocked", user: { ...TEST_USER, ...user } };
}

/**
 * A formatted recovery key used by renderer tests: the first 26 alphabet
 * characters, `0123-4567-89AB-CDEF-GHJK-MNPQ-RS`. Built, not written out, so
 * secret scanners do not mistake test data for a key.
 */
export const TEST_RECOVERY_KEY = formatRecoveryKey(
  CROCKFORD_BASE32.slice(0, RECOVERY_KEY_LENGTH)
);

const ok = <T>(data: T): Promise<{ ok: true; data: T }> =>
  Promise.resolve({ ok: true as const, data });

/** A dashboard of a data folder without expenses, seen from `today`. */
export function emptyDashboard(today: string): Dashboard {
  const zero = (from: string, to: string): Dashboard["month"] => ({
    from,
    to,
    count: 0,
    totalMinor: "0",
  });
  return {
    hasExpenses: false,
    month: zero(addMonths(today, 0), today),
    previousToDate: zero(addMonths(today, -1), addMonths(today, -1)),
    previousMonth: zero(addMonths(today, -1), addMonths(today, -1)),
    changeBasisPoints: null,
    topFamilies: [],
    topClasses: [],
    trend: monthKeys(addMonths(today, -11), today).map((month) => ({
      month,
      totalMinor: "0",
    })),
    recent: [],
  };
}

/** A fake `window.spendfold` whose events tests can fire. */
export interface IFakeApi {
  readonly api: SpendfoldApi;
  /** Calls every `on.preferencesChanged` listener. */
  readonly emitPreferences: (
    payload: EventPayload<"preferences:changed">
  ) => void;
  /** Calls every `on.menuCommand` listener. */
  readonly emitMenuCommand: (payload: EventPayload<"menu:command">) => void;
  /** Calls every `on.sessionLocked` listener. */
  readonly emitSessionLocked: (payload: EventPayload<"session:locked">) => void;
  /** The session state the app starts in. */
  readonly session: SessionState;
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
    readonly session?: SessionState;
  } = {}
): IFakeApi {
  const session = overrides.session ?? unlocked();
  let current = overrides.preferences ?? TEST_PREFERENCES;
  const preferencesChanged = listeners<UiPreferences>();
  const menuCommand = listeners<EventPayload<"menu:command">>();
  const sessionLocked = listeners<EventPayload<"session:locked">>();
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
    session: {
      getState: vi.fn(() => ok(session)),
      touch: vi.fn(() => ok(null)),
    },
    setup: {
      prepare: vi.fn(() =>
        ok({
          recoveryKey: TEST_RECOVERY_KEY,
          confirmGroups: [1, 3] as [number, number],
        })
      ),
      complete: vi.fn(() => ok(TEST_USER)),
    },
    auth: {
      signIn: vi.fn(() => ok(TEST_USER)),
      recover: vi.fn(() => ok(TEST_USER)),
      changePassword: vi.fn(() => ok(TEST_USER)),
      lock: vi.fn(() => ok(null)),
    },
    users: {
      list: vi.fn(() => ok([])),
      create: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      update: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      setActive: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      resetPassword: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      regenerateRecoveryKey: vi.fn(() =>
        ok({ recoveryKey: TEST_RECOVERY_KEY })
      ),
    },
    clipboard: {
      writeRecoveryKey: vi.fn(() => ok(null)),
    },
    families: {
      list: vi.fn(
        (query: {
          page?: number | undefined;
          pageSize?: PageSize | undefined;
        }) =>
          ok({
            rows: [],
            total: 0,
            page: query.page ?? 1,
            pageSize: query.pageSize ?? 25,
          })
      ),
      options: vi.fn(() => ok([])),
      create: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      update: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      delete: vi.fn(() => ok(null)),
      exportCsv: vi.fn(() => ok({ saved: true })),
    },
    classes: {
      list: vi.fn(
        (query: {
          page?: number | undefined;
          pageSize?: PageSize | undefined;
        }) =>
          ok({
            rows: [],
            total: 0,
            page: query.page ?? 1,
            pageSize: query.pageSize ?? 25,
          })
      ),
      options: vi.fn(() => ok([])),
      create: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      update: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      delete: vi.fn(() => ok(null)),
      exportCsv: vi.fn(() => ok({ saved: true })),
    },
    expenses: {
      list: vi.fn(
        (query: {
          page?: number | undefined;
          pageSize?: PageSize | undefined;
        }) =>
          ok({
            rows: [],
            total: 0,
            page: query.page ?? 1,
            pageSize: query.pageSize ?? 25,
            summary: {
              count: 0,
              totalMinor: "0",
              minMinor: null,
              maxMinor: null,
            },
          })
      ),
      get: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      create: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      update: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      delete: vi.fn(() => ok(null)),
      exportCsv: vi.fn(() => ok({ saved: true })),
    },
    attachments: {
      get: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      saveCopy: vi.fn(() => ok({ saved: true })),
    },
    settings: {
      get: vi.fn(() => ok(TEST_SETTINGS)),
      update: vi.fn(() => Promise.reject(new Error("not stubbed"))),
      openDataFolder: vi.fn(() => ok(null)),
    },
    audit: {
      list: vi.fn(
        (query: {
          page?: number | undefined;
          pageSize?: PageSize | undefined;
        }) =>
          ok({
            rows: [],
            total: 0,
            page: query.page ?? 1,
            pageSize: query.pageSize ?? 25,
          })
      ),
      exportCsv: vi.fn(() => ok({ saved: true })),
    },
    backup: {
      export: vi.fn(() => ok({ saved: true })),
      inspect: vi.fn(() => ok({ canceled: true as const })),
      import: vi.fn(() => ok(null)),
      discard: vi.fn(() => ok(null)),
    },
    dashboard: {
      get: vi.fn((query: { today: string }) => ok(emptyDashboard(query.today))),
    },
    reports: {
      get: vi.fn(
        (query: { groupBy?: "family" | "class" | "month" | undefined }) =>
          ok({
            groupBy: query.groupBy ?? "family",
            rows: [],
            summary: {
              count: 0,
              totalMinor: "0",
              minMinor: null,
              maxMinor: null,
            },
          })
      ),
      exportCsv: vi.fn(() => ok({ saved: true })),
    },
    print: {
      expenses: vi.fn(() => ok({ done: true })),
      report: vi.fn(() => ok({ done: true })),
    },
    on: {
      sessionLocked: vi.fn(sessionLocked.subscribe),
      preferencesChanged: vi.fn(preferencesChanged.subscribe),
      menuCommand: vi.fn(menuCommand.subscribe),
    },
  };
  return {
    api,
    emitPreferences: preferencesChanged.emit,
    emitMenuCommand: menuCommand.emit,
    emitSessionLocked: sessionLocked.emit,
    session,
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
