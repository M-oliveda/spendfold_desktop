import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { describe, expect, it, vi } from "vitest";

import { IpcError } from "@/lib/ipc.ts";
import { stubSpendfold } from "@/test/fake-api.ts";
import { renderWithProviders } from "@/test/render-app.tsx";

import { describeError, RouteError } from "./route-error.tsx";

function Boom(): React.JSX.Element {
  throw new TypeError("secret amount 12.50");
}

describe("describeError", () => {
  it("keeps the kind and code, never the message", () => {
    expect(describeError(new IpcError({ code: "SPF-3001" }))).toStrictEqual({
      name: "IpcError",
      code: "SPF-3001",
    });
    expect(describeError(new RangeError("12.50"))).toStrictEqual({
      name: "RangeError",
    });
    expect(describeError("text")).toStrictEqual({ name: "string" });
  });
});

describe("RouteError", () => {
  function renderFailingRoute() {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fake = stubSpendfold();
    const router = createMemoryRouter([
      { path: "/", element: <Boom />, errorElement: <RouteError /> },
    ]);
    renderWithProviders(<RouterProvider router={router} />, fake);
    return fake;
  }

  it("shows the recovery screen and logs the error without its message", async () => {
    const fake = renderFailingRoute();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong"
    );
    await waitFor(() => {
      expect(fake.api.log.write).toHaveBeenCalledWith({
        level: "error",
        message: "a screen failed to render",
        context: { name: "TypeError" },
      });
    });
    expect(
      JSON.stringify(vi.mocked(fake.api.log.write).mock.calls)
    ).not.toContain("12.50");
  });

  it("reloads the window on request", async () => {
    const user = userEvent.setup();
    const reload = vi.fn();
    // jsdom's location.reload cannot be spied on; the memory router does not
    // read window.location.
    vi.stubGlobal("location", { reload });
    renderFailingRoute();
    await user.click(await screen.findByRole("button", { name: "Reload" }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it("links back to the dashboard", async () => {
    renderFailingRoute();
    expect(
      await screen.findByRole("link", { name: "Go to the dashboard" })
    ).toHaveAttribute("href", "/");
  });
});
