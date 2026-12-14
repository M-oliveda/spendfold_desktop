import { describe, expect, it, vi } from "vitest";

import { guardUnload } from "./unload-guard.ts";

import type { ICancellableEvent } from "./security.ts";
import type { IUnloadContents } from "./unload-guard.ts";

function setup(leave: boolean) {
  let listener: ((event: ICancellableEvent) => void) | undefined;
  const contents: IUnloadContents = {
    on: (_event, handler) => {
      listener = handler;
    },
  };
  const confirmLeave = vi.fn(() => leave);
  guardUnload(contents, confirmLeave);
  const event = { preventDefault: vi.fn() };
  listener?.(event);
  return { event, confirmLeave };
}

describe("guardUnload", () => {
  it("lets the page unload when the user chooses to leave", () => {
    const { event, confirmLeave } = setup(true);
    expect(confirmLeave).toHaveBeenCalledOnce();
    expect(event.preventDefault).toHaveBeenCalledOnce();
  });

  it("keeps the page when the user chooses to stay", () => {
    const { event } = setup(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});
