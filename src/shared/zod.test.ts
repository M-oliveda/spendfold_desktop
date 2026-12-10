import { describe, expect, it } from "vitest";
import { globalConfig } from "zod/v4/core";

import { z } from "./zod.ts";

describe("shared zod", () => {
  it("turns on jitless mode, so no schema is compiled with eval", () => {
    expect(globalConfig.jitless).toBe(true);
  });

  it("re-exports a working z", () => {
    expect(z.string().safeParse("ok").success).toBe(true);
  });
});
