import { describe, expect, it } from "vitest";

import { ERROR_CODES } from "../errors.ts";
import { NAMESPACES, SUPPORTED_LANGUAGES } from "./config.ts";
import { diffLocale } from "./missing-keys.ts";
import { createI18nOptions, RESOURCES, SOURCE_RESOURCES } from "./resources.ts";

// MASTERPLAN 4.9: a test fails when a key is missing in any locale. The same
// check runs as `npm run check:locales` (scripts/check-locales.ts).
describe("translations", () => {
  const others = SUPPORTED_LANGUAGES.filter((language) => language !== "en");

  it.each(
    others.flatMap((language) =>
      NAMESPACES.map((namespace) => [language, namespace] as const)
    )
  )("%s/%s matches the English keys", (language, namespace) => {
    expect(
      diffLocale(SOURCE_RESOURCES[namespace], RESOURCES[language][namespace])
    ).toStrictEqual({ missing: [], empty: [], extra: [], invalid: [] });
  });

  it("has no empty English text", () => {
    for (const namespace of NAMESPACES) {
      expect(
        diffLocale(SOURCE_RESOURCES[namespace], SOURCE_RESOURCES[namespace])
          .empty
      ).toStrictEqual([]);
    }
  });

  it("has a message for every error code", () => {
    for (const code of Object.values(ERROR_CODES)) {
      expect(SOURCE_RESOURCES.errors).toHaveProperty([code]);
    }
  });
});

describe("createI18nOptions", () => {
  it("builds synchronous options with English as the fallback", () => {
    const options = createI18nOptions("fr");
    expect(options).toMatchObject({
      lng: "fr",
      fallbackLng: "en",
      defaultNS: "common",
      initAsync: false,
      interpolation: { escapeValue: false },
    });
    expect(options.resources).toBe(RESOURCES);
  });
});
