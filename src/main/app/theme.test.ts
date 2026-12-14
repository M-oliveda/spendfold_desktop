import { describe, expect, it } from "vitest";

import { WINDOW_BACKGROUND, windowBackground } from "./theme.ts";

describe("windowBackground", () => {
  it("matches the page background of each theme", () => {
    expect(windowBackground(true)).toBe(WINDOW_BACKGROUND.dark);
    expect(windowBackground(false)).toBe(WINDOW_BACKGROUND.light);
  });
});
