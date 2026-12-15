import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { settingsUpdateSchema } from "../../../shared/schemas/settings.ts";
import { settings } from "../../db/schema.ts";
import { CALL_CONTEXT, createCatalogWorld } from "../../test/catalog.ts";
import { createSettingsHandlers } from "./handlers.ts";
import { readCurrency, readReportTitle, readSettings } from "./repository.ts";
import { createSettingsService } from "./service.ts";

import type { Preferences } from "../../../shared/schemas/preferences.ts";
import type { SettingsUpdate } from "../../../shared/schemas/settings.ts";
import type { ICatalogWorld } from "../../test/catalog.ts";
import type { ISettingsService } from "./service.ts";

// Integration tests on a real encrypted data folder (MASTERPLAN 7).
let w: ICatalogWorld;
let preferences: Preferences;
let failPreferences: boolean;
let autoLockChanges: number;
let service: ISettingsService;

beforeEach(async () => {
  w = await createCatalogWorld();
  preferences = { theme: "system", updateCheck: true, sidebarCollapsed: false };
  failPreferences = false;
  autoLockChanges = 0;
  service = createSettingsService({
    session: w.world.session,
    clock: w.world.clock,
    preferences: {
      get: () => preferences,
      update: (patch) => {
        if (failPreferences) {
          throw new Error("disk full");
        }
        preferences = { ...preferences, ...patch };
        return preferences;
      },
    },
    updatesInThisBuild: false,
    dataFolder: "/data/Spendfold",
    onAutoLockChanged: () => {
      autoLockChanges += 1;
    },
  });
});

afterEach(async () => {
  await w.world.cleanup();
});

function update(patch: SettingsUpdate): ReturnType<ISettingsService["update"]> {
  return service.update(settingsUpdateSchema.parse(patch));
}

describe("settings:get", () => {
  it("reads every setting a new folder has", () => {
    expect(service.get()).toStrictEqual({
      currency: "USD",
      currencyLocked: false,
      reportTitle: "Spendfold",
      autoLockMinutes: 15,
      updateCheck: { enabled: true, activeInThisBuild: false },
      dataFolder: "/data/Spendfold",
    });
  });

  it("locks the currency once an expense exists", () => {
    const family = w.families.create({ name: "Home", description: null });
    w.addExpense(
      w.classes.create({ familyId: family.id, name: "Rent", description: null })
        .id
    );
    expect(service.get().currencyLocked).toBe(true);
  });

  it("fails loudly without the settings row", () => {
    w.world.session.db().delete(settings).run();
    for (const read of [readSettings, readReportTitle, readCurrency]) {
      expect(() => read(w.world.session.db())).toThrow(
        "The settings row is missing"
      );
    }
  });
});

describe("settings:update", () => {
  it("changes the row, records one audit event and restarts auto-lock", () => {
    const view = update({
      reportTitle: "  Home budget  ",
      autoLockMinutes: null,
      currency: "EUR",
    });
    expect(view).toMatchObject({
      reportTitle: "Home budget",
      autoLockMinutes: null,
      currency: "EUR",
    });
    expect(autoLockChanges).toBe(1);
    expect(w.audit().at(-1)).toStrictEqual({
      action: "UPDATE",
      entity: "settings",
      entityId: 1,
    });
  });

  it("saves the update switch in the preferences, without auto-lock", () => {
    expect(update({ updateCheck: false }).updateCheck.enabled).toBe(false);
    expect(preferences.updateCheck).toBe(false);
    expect(autoLockChanges).toBe(0);
  });

  it("rolls the database back when the preferences cannot be saved", () => {
    failPreferences = true;
    expect(() => update({ reportTitle: "New", updateCheck: false })).toThrow(
      "disk full"
    );
    expect(service.get().reportTitle).toBe("Spendfold");
    expect(w.audit().some((event) => event.entity === "settings")).toBe(false);
  });

  it("refuses another currency once expenses exist, but keeps the same one", () => {
    const family = w.families.create({ name: "Home", description: null });
    w.addExpense(
      w.classes.create({ familyId: family.id, name: "Rent", description: null })
        .id
    );
    expect(() => update({ currency: "JPY" })).toThrow(
      expect.objectContaining({ code: "SPF-2010" }) as Error
    );
    expect(update({ currency: "USD", reportTitle: "Same" }).currency).toBe(
      "USD"
    );
  });

  it("answers SESSION_LOCKED while locked", () => {
    w.world.session.lock("manual");
    expect(() => update({ reportTitle: "x" })).toThrow(
      expect.objectContaining({ code: "SPF-3001" }) as Error
    );
  });
});

describe("handlers", () => {
  it("serve the three channels", async () => {
    const open = vi.fn(() => Promise.resolve());
    const handlers = createSettingsHandlers(service, open);
    expect(
      (await handlers["settings:get"](undefined, CALL_CONTEXT)).reportTitle
    ).toBe("Spendfold");
    expect(
      (await handlers["settings:update"]({ autoLockMinutes: 5 }, CALL_CONTEXT))
        .autoLockMinutes
    ).toBe(5);
    expect(
      await handlers["settings:openDataFolder"](undefined, CALL_CONTEXT)
    ).toBeNull();
    expect(open).toHaveBeenCalledOnce();
  });
});
