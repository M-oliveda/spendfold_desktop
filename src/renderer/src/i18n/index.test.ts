import { describe, expect, it } from "vitest";

import { createRendererI18n } from "./index.ts";

describe("createRendererI18n", () => {
  it("is ready synchronously in the requested language", () => {
    const i18n = createRendererI18n("es");
    expect(i18n.isInitialized).toBe(true);
    expect(i18n.language).toBe("es");
    expect(i18n.t("errors:SPF-3002")).toBe(
      "No tienes permiso para hacer esto."
    );
  });

  it("interpolates without HTML escaping (React escapes)", () => {
    const i18n = createRendererI18n("en");
    expect(i18n.t("errors:unknown", { code: "<SPF-1>" })).toBe(
      "Something went wrong (code <SPF-1>)."
    );
  });
});
