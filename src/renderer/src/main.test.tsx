import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("main", () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = "";
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("mounts the app into #root", async () => {
    const root = document.createElement("div");
    root.id = "root";
    document.body.append(root);

    await act(async () => {
      await import("./main.tsx");
    });

    expect(await screen.findByRole("main")).toBeInTheDocument();
  });

  it("fails loudly when #root is missing", async () => {
    await expect(import("./main.tsx")).rejects.toThrow(
      "The #root element is missing from index.html."
    );
  });
});
