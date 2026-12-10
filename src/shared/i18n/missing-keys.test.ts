import { describe, expect, it } from "vitest";

import { diffLocale, isCleanDiff } from "./missing-keys.ts";

const reference = {
  title: "Spendfold",
  errors: { locked: "Locked", items_one: "{{count}} item" },
  plural_other: "{{count}} items",
};

describe("diffLocale", () => {
  it("finds nothing when the keys match", () => {
    const diff = diffLocale(reference, structuredClone(reference));
    expect(diff).toStrictEqual({
      missing: [],
      empty: [],
      extra: [],
      invalid: [],
    });
    expect(isCleanDiff(diff)).toBe(true);
  });

  it("compares plural keys without their suffix", () => {
    const french = {
      title: "Spendfold",
      errors: {
        locked: "Verrouillé",
        items_one: "{{count}} élément",
        items_many: "{{count}} d’éléments",
      },
      plural_one: "{{count}} élément",
      plural_other: "{{count}} éléments",
    };
    expect(isCleanDiff(diffLocale(reference, french))).toBe(true);
  });

  it("reports missing, extra, empty and invalid keys, sorted", () => {
    const diff = diffLocale(reference, {
      title: " ",
      errors: { unknown: "?", nested: ["array"] },
      plural_other: 3,
    });
    expect(diff).toStrictEqual({
      missing: ["errors.items", "errors.locked", "plural"],
      empty: ["title"],
      extra: ["errors.unknown"],
      invalid: ["errors.nested", "plural_other"],
    });
    expect(isCleanDiff(diff)).toBe(false);
  });

  it("flags a file that is not an object", () => {
    const diff = diffLocale(reference, ["not", "an", "object"]);
    expect(diff.invalid).toStrictEqual(["(root)"]);
    expect(diff.missing).toStrictEqual([
      "errors.items",
      "errors.locked",
      "plural",
      "title",
    ]);
  });

  it.each([
    [{ missing: ["a"], empty: [], extra: [], invalid: [] }],
    [{ missing: [], empty: ["a"], extra: [], invalid: [] }],
    [{ missing: [], empty: [], extra: ["a"], invalid: [] }],
    [{ missing: [], empty: [], extra: [], invalid: ["a"] }],
  ])("treats any finding as not clean: %j", (diff) => {
    expect(isCleanDiff(diff)).toBe(false);
  });
});
