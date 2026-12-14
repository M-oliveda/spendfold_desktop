import { describe, expect, it, vi } from "vitest";

import { createClipboardHandlers } from "./handlers.ts";
import { createClipboardService } from "./service.ts";

describe("clipboard", () => {
  it("copies a recovery key in its grouped form", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const handlers = createClipboardHandlers(createClipboardService(writeText));
    await expect(
      handlers["clipboard:writeRecoveryKey"]("0123456789ABCDEFGHJKMNPQRS", {
        correlationId: "c",
        logger: undefined as never,
        session: null,
      })
    ).resolves.toBeNull();
    expect(writeText).toHaveBeenCalledWith("0123-4567-89AB-CDEF-GHJK-MNPQ-RS");
  });
});
