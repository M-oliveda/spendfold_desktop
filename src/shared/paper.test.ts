import { describe, expect, it } from "vitest";

import { paperSizeFor } from "./paper.ts";

describe("paperSizeFor", () => {
  it.each([
    ["en-US", "Letter"],
    ["es-MX", "Letter"],
    ["fr-CA", "Letter"],
    ["en", "Letter"],
    ["en-GB", "A4"],
    ["pt-BR", "A4"],
    ["fr", "A4"],
    ["not a locale", "A4"],
  ])("gives %s %s", (locale, paper) => {
    expect(paperSizeFor(locale)).toBe(paper);
  });
});
