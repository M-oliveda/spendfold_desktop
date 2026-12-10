import { describe, expect, it } from "vitest";

import { DEFAULT_LANGUAGE, resolveLanguage } from "./config.ts";

describe("resolveLanguage", () => {
  it.each([
    [["es-AR"], "es"],
    [["pt-BR"], "pt"],
    [["pt-PT"], "pt"],
    [["fr-CA", "en-US"], "fr"],
    [["de-DE", "fr-FR"], "fr"],
    [["EN-gb"], "en"],
    [["zh-Hant-TW"], "en"],
  ])("resolves %j to %s", (preferred, expected) => {
    expect(resolveLanguage(preferred)).toBe(expected);
  });

  it("falls back to English when no locale is given", () => {
    expect(resolveLanguage([])).toBe(DEFAULT_LANGUAGE);
  });

  it("skips malformed tags", () => {
    expect(resolveLanguage(["not a tag!", "es"])).toBe("es");
  });
});
