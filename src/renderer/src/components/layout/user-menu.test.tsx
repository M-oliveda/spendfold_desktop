import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubSpendfold, unlocked } from "@/test/fake-api.ts";
import { renderApp } from "@/test/render-app.tsx";

afterEach(() => {
  window.location.hash = "";
});

const PASSWORD = "a long passphrase";

describe("UserMenu", () => {
  it("shows the account and locks", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold();
    renderApp("/", fake);
    await user.click(
      await screen.findByRole("button", { name: "Account menu of Ana Pérez" })
    );
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("Administrator")).toBeVisible();
    expect(within(menu).getByText("Ctrl+L")).toBeVisible();
    await user.click(within(menu).getByRole("menuitem", { name: /Lock/u }));
    expect(
      await screen.findByRole("heading", { name: "Sign in" })
    ).toBeInTheDocument();
    expect(fake.api.auth.lock).toHaveBeenCalledOnce();
  });

  it("changes the password in a dialog", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold();
    renderApp("/", fake);
    await user.click(
      await screen.findByRole("button", { name: "Account menu of Ana Pérez" })
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Change password" })
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Change your password",
    });
    await user.type(
      within(dialog).getByLabelText("Current password"),
      "my old passphrase"
    );
    await user.type(within(dialog).getByLabelText("New password"), PASSWORD);
    await user.type(
      within(dialog).getByLabelText("Repeat the password"),
      PASSWORD
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Save password" })
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "Change your password" })
      ).not.toBeInTheDocument();
    });
    expect(
      await screen.findAllByText("Your password was changed.")
    ).not.toHaveLength(0);
  });

  it("shows a busy button and a wrong current password", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold();
    let answer: (value: {
      ok: false;
      error: { code: "SPF-3004" };
    }) => void = () => undefined;
    vi.mocked(fake.api.auth.changePassword).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      })
    );
    renderApp("/", fake);
    await user.click(
      await screen.findByRole("button", { name: "Account menu of Ana Pérez" })
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Change password" })
    );
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Current password"), "x");
    await user.type(within(dialog).getByLabelText("New password"), PASSWORD);
    await user.type(
      within(dialog).getByLabelText("Repeat the password"),
      PASSWORD
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Save password" })
    );
    await waitFor(() => {
      expect(
        within(dialog).getByRole("button", { name: "Save password" })
      ).toBeDisabled();
    });
    expect(dialog.querySelector('[data-slot="spinner"]')).not.toBeNull();
    answer({ ok: false, error: { code: "SPF-3004" } });
    expect(
      await within(dialog).findByText(/username or password is not correct/u)
    ).toBeInTheDocument();
  });

  it("lists Users for admins only, and locks from the palette", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: unlocked({ role: "VIEWER" }) });
    renderApp("/", fake);
    await screen.findByRole("heading", { name: "Dashboard" });
    expect(
      screen.queryByRole("link", { name: "Users" })
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Administration")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Search commands/u }));
    await user.click(await screen.findByRole("option", { name: /Lock/u }));
    expect(
      await screen.findByRole("heading", { name: "Sign in" })
    ).toBeInTheDocument();
  });

  it("shows the admin group and the shortcut-less palette entry", async () => {
    const user = userEvent.setup();
    renderApp("/", stubSpendfold(), { cacheAppInfo: false });
    expect(await screen.findByText("Administration")).toBeVisible();
    expect(screen.getByRole("link", { name: "Users" })).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Account menu of Ana Pérez" })
    );
    expect(await screen.findByRole("menuitem", { name: "Lock" })).toBeVisible();
  });
});
