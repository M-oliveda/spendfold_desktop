import { describe, expect, it, vi } from "vitest";

import { preferencesSchema } from "../../../shared/schemas/preferences.ts";
import { createPreferencesHandlers } from "./handlers.ts";
import { createPreferencesService } from "./service.ts";

import type { Preferences } from "../../../shared/schemas/preferences.ts";
import type { ICallContext } from "../../ipc/router.ts";
import type { IPreferencesStore } from "../../lib/preferences.ts";

function memoryStore(initial: Partial<Preferences> = {}): IPreferencesStore {
  let current = preferencesSchema.parse(initial);
  return {
    get: () => current,
    update: (patch) => {
      current = preferencesSchema.parse({ ...current, ...patch });
      return current;
    },
  };
}

function setup(initial: Partial<Preferences> = {}) {
  const onChange = vi.fn();
  const store = memoryStore(initial);
  const service = createPreferencesService({
    store,
    preferredLanguages: () => ["fr-CA", "en"],
    onChange,
  });
  return { service, store, onChange };
}

describe("createPreferencesService", () => {
  it("resolves the OS language until one is saved", () => {
    const { service } = setup();
    expect(service.get()).toStrictEqual({
      theme: "system",
      language: "fr",
      sidebarCollapsed: false,
    });
  });

  it("returns the saved values", () => {
    const { service } = setup({
      theme: "dark",
      language: "pt",
      sidebarCollapsed: true,
    });
    expect(service.get()).toStrictEqual({
      theme: "dark",
      language: "pt",
      sidebarCollapsed: true,
    });
  });

  it("saves a change and applies it with the previous values", () => {
    const { service, store, onChange } = setup();
    const next = service.update({ theme: "dark", language: "es" });
    expect(next).toStrictEqual({
      theme: "dark",
      language: "es",
      sidebarCollapsed: false,
    });
    expect(store.get().language).toBe("es");
    expect(onChange).toHaveBeenCalledExactlyOnceWith(next, {
      theme: "system",
      language: "fr",
      sidebarCollapsed: false,
    });
  });

  it("keeps the other preferences, such as the window bounds", () => {
    const window = { x: 0, y: 0, width: 1024, height: 700, maximized: false };
    const { service, store } = setup({ window, updateCheck: false });
    service.update({ sidebarCollapsed: true });
    expect(store.get()).toMatchObject({ window, updateCheck: false });
  });

  it.each([
    ["the theme", { theme: "system" }],
    ["the language", { language: "fr" }],
    ["the sidebar", { sidebarCollapsed: false }],
  ] as const)("does not apply an unchanged %s", (_name, patch) => {
    const { service, onChange } = setup();
    service.update(patch);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("saves the resolved OS language when the user picks it", () => {
    const { service, store, onChange } = setup();
    service.update({ language: "fr" });
    expect(store.get().language).toBe("fr");
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("createPreferencesHandlers", () => {
  it("serves preferences:get and preferences:update", async () => {
    const { service } = setup();
    const handlers = createPreferencesHandlers(service);
    const context = {} as ICallContext;
    expect(await handlers["preferences:get"](undefined, context)).toStrictEqual(
      service.get()
    );
    expect(
      await handlers["preferences:update"]({ theme: "light" }, context)
    ).toMatchObject({ theme: "light" });
  });
});
