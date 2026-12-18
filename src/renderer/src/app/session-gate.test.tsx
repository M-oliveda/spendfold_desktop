import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SESSION_QUERY_KEY } from "@/features/auth/hooks.ts";
import { useSessionUiStore } from "@/stores/session.ts";
import { stubSpendfold, unlocked } from "@/test/fake-api.ts";
import { renderApp } from "@/test/render-app.tsx";

import { redirectFor } from "./session-gate.tsx";

afterEach(() => {
  window.location.hash = "";
  useSessionUiStore.setState({ lockReason: undefined, lastUsername: "" });
});

describe("redirectFor", () => {
  it.each([
    [{ status: "setup" }, "/", "/setup"],
    [{ status: "setup" }, "/setup", undefined],
    [{ status: "locked" }, "/users", "/lock"],
    [{ status: "locked" }, "/lock", undefined],
    [{ status: "locked" }, "/lock/recover", undefined],
    [{ status: "incomplete" }, "/users", undefined],
    [unlocked({ mustChangePassword: true }), "/", "/change-password"],
    [unlocked({ mustChangePassword: true }), "/change-password", undefined],
    [unlocked(), "/lock", "/"],
    [unlocked(), "/setup", "/"],
    [unlocked(), "/users", undefined],
    // The guide is open in every state; signed in, it is the shell's help.
    [{ status: "locked" }, "/guide/backup", undefined],
    [{ status: "locked" }, "/help/backup", "/lock"],
    [{ status: "setup" }, "/guide", undefined],
    [{ status: "incomplete" }, "/guide/error-codes/SPF-1006", undefined],
    [unlocked({ mustChangePassword: true }), "/guide", undefined],
    [unlocked({ mustChangePassword: true }), "/help", "/change-password"],
    [unlocked(), "/guide/backup", "/help/backup"],
    [unlocked(), "/guide", "/help"],
    [unlocked(), "/help", undefined],
  ] as const)("%j at %s goes to %s", (state, path, target) => {
    expect(redirectFor(state, path)).toBe(target);
  });
});

describe("SessionGate", () => {
  it("starts a first run in the setup wizard", async () => {
    renderApp("/", stubSpendfold({ session: { status: "setup" } }));
    expect(
      await screen.findByRole("heading", { name: "Choose your language" })
    ).toBeInTheDocument();
  });

  it("shows the lock screen while locked", async () => {
    renderApp("/users", stubSpendfold({ session: { status: "locked" } }));
    expect(
      await screen.findByRole("heading", { name: "Sign in" })
    ).toBeInTheDocument();
  });

  it("explains an incomplete data folder on every path", async () => {
    renderApp("/users", stubSpendfold({ session: { status: "incomplete" } }));
    expect(
      await screen.findByText("The data folder needs attention")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "SPF-1006 · What does this mean?" })
    ).toHaveAttribute("href", "#/guide/error-codes/SPF-1006");
  });

  it("opens the help without an account from an incomplete folder", async () => {
    renderApp(
      "/guide/error-codes/SPF-1006",
      stubSpendfold({ session: { status: "incomplete" } })
    );
    expect(
      await screen.findByRole("heading", { name: "Error codes", level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.queryByText("The data folder needs attention")
    ).not.toBeInTheDocument();
  });

  it.each([
    [{ status: "locked" } as const, "#/guide"],
    [unlocked(), "#/help"],
  ])("opens help from the menu while %j", async (session, hash) => {
    const fake = stubSpendfold({ session });
    renderApp("/", fake);
    await screen.findAllByRole("heading");
    act(() => {
      fake.emitMenuCommand({ command: "openHelp" });
    });
    expect(
      await screen.findByRole("heading", { name: "Help center", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe(hash);
  });

  it("forgets the session's data and shows why it locked", async () => {
    const fake = stubSpendfold();
    const { queryClient } = renderApp("/", fake);
    queryClient.setQueryData(["users"], []);
    await screen.findByRole("heading", { name: "Dashboard" });
    act(() => {
      fake.emitSessionLocked({ reason: "idle" });
    });
    expect(
      await screen.findByText(
        "Spendfold locked itself after a period without activity."
      )
    ).toBeInTheDocument();
    expect(queryClient.getQueryData(["users"])).toBeUndefined();
    expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toStrictEqual({
      status: "locked",
    });
    expect(queryClient.getQueryData(["preferences"])).toBeDefined();
  });

  it("reports activity for auto-lock, at most every 30 seconds", async () => {
    const fake = stubSpendfold();
    renderApp("/", fake);
    await screen.findByRole("heading", { name: "Dashboard" });
    const now = vi.spyOn(Date, "now").mockReturnValue(100_000);
    window.dispatchEvent(new KeyboardEvent("keydown"));
    window.dispatchEvent(new Event("pointerdown"));
    expect(fake.api.session.touch).toHaveBeenCalledOnce();
    now.mockReturnValue(130_000);
    window.dispatchEvent(new Event("pointerdown"));
    expect(fake.api.session.touch).toHaveBeenCalledTimes(2);
  });

  it("shows the error screen when the state cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fake = stubSpendfold();
    vi.mocked(fake.api.session.getState).mockResolvedValue({
      ok: false,
      error: { code: "SPF-9001" },
    });
    renderApp("/", fake, { cacheSession: false });
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Something went wrong"
      );
    });
  });

  it("waits for main before the first screen", async () => {
    const fake = stubSpendfold({ session: { status: "locked" } });
    renderApp("/", fake, { cacheSession: false });
    expect(
      await screen.findByRole("heading", { name: "Sign in" })
    ).toBeInTheDocument();
  });
});
