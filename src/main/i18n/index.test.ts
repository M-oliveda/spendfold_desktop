import { describe, expect, it } from "vitest";

import { createMainI18n } from "./index.ts";

describe("createMainI18n", () => {
  it("is ready synchronously in the requested language", () => {
    const i18n = createMainI18n("pt");
    expect(i18n.isInitialized).toBe(true);
    expect(i18n.t("app:author")).toBe("Desenvolvido por Mauricio Oliveda");
  });

  it("creates independent instances", () => {
    const french = createMainI18n("fr");
    const english = createMainI18n("en");
    expect(french.t("help:title")).toBe("Centre d'aide");
    expect(english.t("help:title")).toBe("Help center");
  });
});
