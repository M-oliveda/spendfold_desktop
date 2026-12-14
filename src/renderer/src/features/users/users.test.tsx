import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubSpendfold, TEST_RECOVERY_KEY, unlocked } from "@/test/fake-api.ts";
import { renderApp } from "@/test/render-app.tsx";

import type { IFakeApi } from "@/test/fake-api.ts";
import type { UserRow } from "@shared/schemas/users.ts";

afterEach(() => {
  window.location.hash = "";
});

const ANA: UserRow = {
  id: 1,
  username: "ana",
  displayName: "Ana Pérez",
  role: "ADMIN",
  isActive: true,
  mustChangePassword: false,
  lastLoginAt: "2026-12-14T09:05:00.000Z",
  createdAt: "2026-12-01T00:00:00.000Z",
};
const BO: UserRow = {
  ...ANA,
  id: 2,
  username: "bo",
  displayName: "Bo",
  role: "EDITOR",
  mustChangePassword: true,
  lastLoginAt: null,
};
const CY: UserRow = {
  ...ANA,
  id: 3,
  username: "cy",
  displayName: "Cy",
  role: "VIEWER",
  isActive: false,
  lastLoginAt: null,
};

const TEMPORARY = "temporary password 1";

type User = ReturnType<typeof userEvent.setup>;

function withUsers(rows: readonly UserRow[] = [ANA, BO, CY]): IFakeApi {
  const fake = stubSpendfold();
  vi.mocked(fake.api.users.list).mockResolvedValue({
    ok: true,
    data: [...rows],
  });
  return fake;
}

function row(name: string): HTMLElement {
  const cell = screen.getByRole("cell", { name });
  const tr = cell.closest("tr");
  if (tr === null) {
    throw new Error(`No row for ${name}`);
  }
  return tr;
}

async function openAction(
  user: User,
  username: string,
  action: string
): Promise<void> {
  await user.click(
    await screen.findByRole("button", { name: `Actions for ${username}` })
  );
  await user.click(await screen.findByRole("menuitem", { name: action }));
}

describe("UsersPage", () => {
  it("lists accounts with role, status and last sign-in", async () => {
    renderApp("/users", withUsers());
    expect(
      await screen.findByRole("heading", { name: "Users" })
    ).toBeInTheDocument();
    await screen.findByRole("cell", { name: "bo" });
    expect(within(row("ana")).getByText("Administrator")).toBeVisible();
    expect(within(row("bo")).getByText("Must change password")).toBeVisible();
    expect(within(row("bo")).getByText("Never")).toBeVisible();
    expect(within(row("cy")).getByText("Inactive")).toBeVisible();
    expect(within(row("ana")).getByText(/2026/u)).toBeVisible();
  });

  it("shows loading, then an error with a retry", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold();
    vi.mocked(fake.api.users.list)
      .mockResolvedValueOnce({ ok: false, error: { code: "SPF-1001" } })
      .mockResolvedValueOnce({ ok: true, data: [ANA] });
    renderApp("/users", fake);
    expect(screen.getByRole("status")).toHaveTextContent("Loading users…");
    expect(
      await screen.findByText(/The data file could not be opened/u)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("cell", { name: "ana" })).toBeVisible();
  });

  it("is not there for other roles", async () => {
    renderApp(
      "/users",
      stubSpendfold({ session: unlocked({ role: "EDITOR" }) })
    );
    expect(
      await screen.findByRole("heading", { name: "Page not found" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Users" })
    ).not.toBeInTheDocument();
  });

  it("offers only Edit on your own row and Activate on inactive ones", async () => {
    const user = userEvent.setup();
    renderApp("/users", withUsers());
    await user.click(
      await screen.findByRole("button", { name: "Actions for ana" })
    );
    expect(await screen.findAllByRole("menuitem")).toHaveLength(1);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Actions for cy" }));
    expect(
      await screen.findByRole("menuitem", { name: "Activate" })
    ).toBeVisible();
  });

  it("creates a user", async () => {
    const user = userEvent.setup();
    const fake = withUsers([ANA]);
    vi.mocked(fake.api.users.create).mockResolvedValue({ ok: true, data: BO });
    renderApp("/users", fake);
    await user.click(await screen.findByRole("button", { name: "New user" }));
    const dialog = await screen.findByRole("dialog", { name: "New user" });
    await user.type(within(dialog).getByLabelText("Username"), "Bo.B");
    await user.type(within(dialog).getByLabelText("Display name"), "Bo");
    await user.click(within(dialog).getByRole("combobox", { name: "Role" }));
    await user.click(await screen.findByRole("option", { name: "Editor" }));
    await user.type(
      within(dialog).getByLabelText("Temporary password"),
      TEMPORARY
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Create user" })
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "New user" })
      ).not.toBeInTheDocument();
    });
    expect(fake.api.users.create).toHaveBeenCalledWith({
      username: "bo.b",
      displayName: "Bo",
      role: "EDITOR",
      temporaryPassword: TEMPORARY,
    });
    expect(await screen.findAllByText("Bo can now sign in.")).not.toHaveLength(
      0
    );
    expect(fake.api.users.list).toHaveBeenCalledTimes(2);
  });

  it("shows why a user could not be created, and can be cancelled", async () => {
    const user = userEvent.setup();
    const fake = withUsers([ANA]);
    vi.mocked(fake.api.users.create).mockResolvedValue({
      ok: false,
      error: { code: "SPF-2002" },
    });
    renderApp("/users", fake);
    await user.click(await screen.findByRole("button", { name: "New user" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Create user" })
    );
    expect(
      await within(dialog).findByText("Fill in this field.")
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Use 3 to 32 letters/u)).toBeVisible();
    await user.type(within(dialog).getByLabelText("Username"), "ana");
    await user.type(within(dialog).getByLabelText("Display name"), "Ana");
    await user.type(
      within(dialog).getByLabelText("Temporary password"),
      TEMPORARY
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Create user" })
    );
    expect(
      await within(dialog).findByText(/already in use/u)
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("edits a user's name and role", async () => {
    const user = userEvent.setup();
    const fake = withUsers();
    vi.mocked(fake.api.users.update).mockResolvedValue({ ok: true, data: BO });
    renderApp("/users", fake);
    await openAction(user, "bo", "Edit");
    const dialog = await screen.findByRole("dialog", { name: "Edit bo" });
    const name = within(dialog).getByLabelText("Display name");
    await user.clear(name);
    await user.type(name, "Bo Bolt");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(fake.api.users.update).toHaveBeenCalledWith({
        id: 2,
        displayName: "Bo Bolt",
        role: "EDITOR",
      });
    });
  });

  it("shows the last-admin rule when editing", async () => {
    const user = userEvent.setup();
    const fake = withUsers();
    vi.mocked(fake.api.users.update).mockResolvedValue({
      ok: false,
      error: { code: "SPF-3006" },
    });
    renderApp("/users", fake);
    await openAction(user, "ana", "Edit");
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(
      await within(dialog).findByText(/last active administrator/u)
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("resets a password and reactivates an account", async () => {
    const user = userEvent.setup();
    const fake = withUsers();
    vi.mocked(fake.api.users.resetPassword).mockResolvedValue({
      ok: true,
      data: BO,
    });
    vi.mocked(fake.api.users.setActive).mockResolvedValue({
      ok: true,
      data: { ...CY, isActive: true },
    });
    renderApp("/users", fake);
    await openAction(user, "bo", "Reset password");
    let dialog = await screen.findByRole("dialog", {
      name: "Reset the password of bo",
    });
    await user.type(
      within(dialog).getByLabelText("Temporary password"),
      TEMPORARY
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Reset password" })
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "Reset the password of bo" })
      ).not.toBeInTheDocument();
    });
    expect(fake.api.users.resetPassword).toHaveBeenCalledWith({
      id: 2,
      temporaryPassword: TEMPORARY,
    });

    await openAction(user, "cy", "Activate");
    dialog = await screen.findByRole("dialog", { name: "Activate cy" });
    await user.click(within(dialog).getByRole("button", { name: "Activate" }));
    expect(
      await within(dialog).findByText("Use at least 12 characters.")
    ).toBeInTheDocument();
    await user.type(
      within(dialog).getByLabelText("Temporary password"),
      TEMPORARY
    );
    await user.click(within(dialog).getByRole("button", { name: "Activate" }));
    await waitFor(() => {
      expect(fake.api.users.setActive).toHaveBeenCalledWith({
        id: 3,
        active: true,
        temporaryPassword: TEMPORARY,
      });
    });
  });

  it("asks before deactivating, and shows a refusal", async () => {
    const user = userEvent.setup();
    const fake = withUsers();
    vi.mocked(fake.api.users.setActive)
      .mockResolvedValueOnce({ ok: false, error: { code: "SPF-3006" } })
      .mockResolvedValueOnce({ ok: true, data: { ...BO, isActive: false } });
    renderApp("/users", fake);
    await openAction(user, "bo", "Deactivate");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Deactivate bo?",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Deactivate" })
    );
    expect(
      await within(dialog).findByText(/last active administrator/u)
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Deactivate" })
    );
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
    expect(fake.api.users.setActive).toHaveBeenLastCalledWith({
      id: 2,
      active: false,
    });

    await openAction(user, "bo", "Deactivate");
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Cancel",
      })
    );
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("creates a new recovery key after the admin's password", async () => {
    const user = userEvent.setup();
    const fake = withUsers();
    vi.mocked(fake.api.users.regenerateRecoveryKey)
      .mockResolvedValueOnce({ ok: false, error: { code: "SPF-3004" } })
      .mockResolvedValueOnce({
        ok: true,
        data: { recoveryKey: TEST_RECOVERY_KEY },
      });
    renderApp("/users", fake);
    await user.click(
      await screen.findByRole("button", { name: "Create a new recovery key" })
    );
    const dialog = await screen.findByRole("dialog", { name: "Recovery key" });
    await user.click(
      within(dialog).getByRole("button", { name: "Create key" })
    );
    expect(
      await within(dialog).findByText("Fill in this field.")
    ).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Your password"), "wrong");
    await user.click(
      within(dialog).getByRole("button", { name: "Create key" })
    );
    expect(
      await within(dialog).findByText(/username or password is not correct/u)
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Create key" })
    );
    expect(
      await within(dialog).findByLabelText("Recovery key")
    ).toHaveTextContent(TEST_RECOVERY_KEY);

    // Escape cannot close it while the key is shown; Done needs the box.
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Done" }));
    expect(
      within(dialog).getByText("Confirm that you have stored the recovery key.")
    ).toBeVisible();
    await user.click(within(dialog).getByRole("checkbox"));
    await user.click(within(dialog).getByRole("button", { name: "Done" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("closes the recovery dialog before a key exists", async () => {
    const user = userEvent.setup();
    renderApp("/users", withUsers());
    await user.click(
      await screen.findByRole("button", { name: "Create a new recovery key" })
    );
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("formats sign-ins with en-US when the app info is missing", async () => {
    renderApp("/users", withUsers([ANA]), { cacheAppInfo: false });
    expect(await screen.findByRole("cell", { name: "ana" })).toBeVisible();
    expect(within(row("ana")).getByText(/2026/u)).toBeVisible();
  });
});
