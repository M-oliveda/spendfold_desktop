import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useSessionUiStore } from "@/stores/session.ts";
import { stubSpendfold, TEST_RECOVERY_KEY, unlocked } from "@/test/fake-api.ts";
import { renderApp, renderWithProviders } from "@/test/render-app.tsx";

import { ChangePasswordPage } from "./change-password-page.tsx";

afterEach(() => {
  window.location.hash = "";
  useSessionUiStore.setState({ lockReason: undefined, lastUsername: "" });
  vi.useRealTimers();
});

const PASSWORD = "a long passphrase";

describe("LockPage", () => {
  it("signs in and opens the dashboard", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: { status: "locked" } });
    renderApp("/lock", fake);
    await user.type(await screen.findByLabelText("Username"), " Ana ");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByRole("heading", { name: "Dashboard" })
    ).toBeInTheDocument();
    expect(fake.api.auth.signIn).toHaveBeenCalledWith({
      username: "ana",
      password: PASSWORD,
    });
    expect(useSessionUiStore.getState().lastUsername).toBe("ana");
  });

  it("validates the fields before calling main", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: { status: "locked" } });
    renderApp("/lock", fake);
    await user.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findAllByText("Fill in this field.")).toHaveLength(2);
    expect(screen.getByLabelText("Username")).toHaveAttribute(
      "aria-invalid",
      "true"
    );
    expect(fake.api.auth.signIn).not.toHaveBeenCalled();
  });

  it("shows a wrong password, clears it and keeps the username", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: { status: "locked" } });
    vi.mocked(fake.api.auth.signIn).mockResolvedValue({
      ok: false,
      error: { code: "SPF-3004" },
    });
    useSessionUiStore.setState({ lastUsername: "ana" });
    renderApp("/lock", fake);
    expect(await screen.findByLabelText("Username")).toHaveValue("ana");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByText("The username or password is not correct.")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveValue("");
    await waitFor(() => {
      expect(screen.getByLabelText("Password")).toHaveFocus();
    });
  });

  it("counts down the login delay before another attempt", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const fake = stubSpendfold({ session: { status: "locked" } });
    vi.mocked(fake.api.auth.signIn).mockResolvedValue({
      ok: false,
      error: { code: "SPF-3010", params: { retryAfterSeconds: 2 } },
    });
    renderApp("/lock", fake);
    await user.type(await screen.findByLabelText("Username"), "ana");
    await user.type(screen.getByLabelText("Password"), "x");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByText("You can try again in 2 seconds.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(
      screen.getByText("You can try again in 1 second.")
    ).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("waits one second when main gives no delay", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: { status: "locked" } });
    vi.mocked(fake.api.auth.signIn).mockResolvedValue({
      ok: false,
      error: { code: "SPF-3010" },
    });
    renderApp("/lock", fake);
    await user.type(await screen.findByLabelText("Username"), "ana");
    await user.type(screen.getByLabelText("Password"), "x");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByText("You can try again in 1 second.")
    ).toBeInTheDocument();
  });

  it("says when the computer's sleep locked the session", async () => {
    useSessionUiStore.setState({ lockReason: "power" });
    renderApp("/lock", stubSpendfold({ session: { status: "locked" } }));
    expect(
      await screen.findByText(/the computer went to sleep/u)
    ).toBeInTheDocument();
  });

  it("asks for an account of the backup after an import", async () => {
    useSessionUiStore.setState({ lockReason: "import" });
    renderApp("/lock", stubSpendfold({ session: { status: "locked" } }));
    expect(
      await screen.findByText(/Sign in with an account from the backup/u)
    ).toBeInTheDocument();
  });

  it("says nothing after a manual lock", async () => {
    useSessionUiStore.setState({ lockReason: "manual" });
    renderApp("/lock", stubSpendfold({ session: { status: "locked" } }));
    await screen.findByRole("heading", { name: "Sign in" });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("links to the recovery form and back", async () => {
    const user = userEvent.setup();
    renderApp("/lock", stubSpendfold({ session: { status: "locked" } }));
    await user.click(
      await screen.findByRole("link", { name: "Forgot your password?" })
    );
    expect(
      await screen.findByRole("heading", {
        name: "Reset an administrator's password",
      })
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Back to sign in" }));
    expect(
      await screen.findByRole("heading", { name: "Sign in" })
    ).toBeInTheDocument();
  });
});

describe("RecoverPage", () => {
  async function fill(
    user: ReturnType<typeof userEvent.setup>,
    values: { key: string; username: string; password: string; repeat: string }
  ): Promise<void> {
    await user.type(await screen.findByLabelText("Recovery key"), values.key);
    await user.type(
      screen.getByLabelText("Administrator's username"),
      values.username
    );
    await user.type(screen.getByLabelText("New password"), values.password);
    await user.type(
      screen.getByLabelText("Repeat the password"),
      values.repeat
    );
    await user.click(
      screen.getByRole("button", { name: "Reset password and sign in" })
    );
  }

  it("resets the password and signs in", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: { status: "locked" } });
    renderApp("/lock/recover", fake);
    await fill(user, {
      key: TEST_RECOVERY_KEY.toLowerCase(),
      username: "Ana",
      password: PASSWORD,
      repeat: PASSWORD,
    });
    expect(
      await screen.findByRole("heading", { name: "Dashboard" })
    ).toBeInTheDocument();
    expect(fake.api.auth.recover).toHaveBeenCalledWith({
      recoveryKey: TEST_RECOVERY_KEY.replaceAll("-", ""),
      username: "ana",
      newPassword: PASSWORD,
    });
  });

  it("checks the key, the repeated password and the username", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: { status: "locked" } });
    renderApp("/lock/recover", fake);
    await fill(user, {
      key: "nope",
      username: "longusername",
      password: "LongUserName",
      repeat: "different password",
    });
    expect(
      await screen.findByText(/doesn't look like a recovery key/u)
    ).toBeInTheDocument();
    expect(fake.api.auth.recover).not.toHaveBeenCalled();
  });

  it("checks that the password was typed the same twice", async () => {
    const user = userEvent.setup();
    renderApp(
      "/lock/recover",
      stubSpendfold({ session: { status: "locked" } })
    );
    await fill(user, {
      key: TEST_RECOVERY_KEY,
      username: "ana",
      password: PASSWORD,
      repeat: "a different passphrase",
    });
    expect(
      await screen.findByText("The passwords don't match.")
    ).toBeInTheDocument();
  });

  it("refuses the username as the password", async () => {
    const user = userEvent.setup();
    renderApp(
      "/lock/recover",
      stubSpendfold({ session: { status: "locked" } })
    );
    await fill(user, {
      key: TEST_RECOVERY_KEY,
      username: "longusername",
      password: "LongUserName",
      repeat: "LongUserName",
    });
    expect(
      await screen.findByText("The password can't be the username.")
    ).toBeInTheDocument();
  });

  it("shows a wrong recovery key", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: { status: "locked" } });
    vi.mocked(fake.api.auth.recover).mockResolvedValue({
      ok: false,
      error: { code: "SPF-3007" },
    });
    renderApp("/lock/recover", fake);
    await fill(user, {
      key: TEST_RECOVERY_KEY,
      username: "ana",
      password: PASSWORD,
      repeat: PASSWORD,
    });
    expect(
      await screen.findByText("This recovery key is not correct.")
    ).toBeInTheDocument();
  });
});

describe("ChangePasswordPage", () => {
  const pending = unlocked({ mustChangePassword: true });

  it("is the only screen until the temporary password is changed", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: pending });
    renderApp("/users", fake);
    expect(
      await screen.findByText(/Ana Pérez, you signed in with a temporary/u)
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText("Temporary password"), "temporary 1");
    await user.type(screen.getByLabelText("New password"), PASSWORD);
    await user.type(screen.getByLabelText("Repeat the password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Save password" }));
    expect(
      await screen.findByRole("heading", { name: "Dashboard" })
    ).toBeInTheDocument();
    expect(fake.api.auth.changePassword).toHaveBeenCalledWith({
      currentPassword: "temporary 1",
      newPassword: PASSWORD,
    });
  });

  it("checks the new password locally", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: pending });
    renderApp("/change-password", fake);
    await user.type(
      await screen.findByLabelText("Temporary password"),
      "same password!"
    );
    await user.type(screen.getByLabelText("New password"), "same password!");
    await user.type(
      screen.getByLabelText("Repeat the password"),
      "same password!"
    );
    await user.click(screen.getByRole("button", { name: "Save password" }));
    expect(
      await screen.findByText(
        "Choose a password different from the current one."
      )
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText("New password"));
    await user.type(screen.getByLabelText("New password"), "ANA");
    await user.clear(screen.getByLabelText("Repeat the password"));
    await user.type(screen.getByLabelText("Repeat the password"), "ANA");
    await user.click(screen.getByRole("button", { name: "Save password" }));
    expect(
      await screen.findByText("Use at least 12 characters.")
    ).toBeVisible();
    expect(fake.api.auth.changePassword).not.toHaveBeenCalled();
  });

  it("refuses the username as the new password", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({
      session: unlocked({ mustChangePassword: true, username: "longusername" }),
    });
    renderApp("/change-password", fake);
    await user.type(
      await screen.findByLabelText("Temporary password"),
      "temporary 1"
    );
    await user.type(screen.getByLabelText("New password"), "LongUserName");
    await user.type(
      screen.getByLabelText("Repeat the password"),
      "LongUserName"
    );
    await user.click(screen.getByRole("button", { name: "Save password" }));
    expect(
      await screen.findByText("The password can't be the username.")
    ).toBeInTheDocument();
  });

  it("can lock instead", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold({ session: pending });
    renderApp("/change-password", fake);
    await user.click(await screen.findByRole("button", { name: "Lock" }));
    expect(
      await screen.findByRole("heading", { name: "Sign in" })
    ).toBeInTheDocument();
    expect(fake.api.auth.lock).toHaveBeenCalledOnce();
  });

  it("renders nothing without a session", () => {
    const { container } = renderWithProviders(
      <ChangePasswordPage />,
      stubSpendfold({ session: { status: "locked" } })
    );
    expect(container).toBeEmptyDOMElement();
  });
});
