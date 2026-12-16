import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { currencyLabel } from "@/components/form/currency-field.tsx";
import { stubSpendfold, TEST_RECOVERY_KEY } from "@/test/fake-api.ts";
import { renderApp } from "@/test/render-app.tsx";

import type { IFakeApi } from "@/test/fake-api.ts";

afterEach(() => {
  window.location.hash = "";
});

const PASSWORD = "a long passphrase";
// TEST_RECOVERY_KEY's groups; the fake asks for groups 2 and 4.
const GROUP_2 = "4567";
const GROUP_4 = "CDEF";

type User = ReturnType<typeof userEvent.setup>;

function firstRun(): IFakeApi {
  return stubSpendfold({ session: { status: "setup" } });
}

async function next(user: User): Promise<void> {
  await user.click(screen.getByRole("button", { name: "Next" }));
}

async function toAccount(user: User): Promise<void> {
  await screen.findByRole("heading", { name: "Choose your language" });
  await next(user);
  await screen.findByRole("heading", { name: "Choose a theme" });
  await next(user);
  await screen.findByRole("heading", { name: "Choose your currency" });
  await next(user);
  await screen.findByRole("heading", { name: "Create the administrator" });
}

async function fillAccount(
  user: User,
  repeat: string = PASSWORD
): Promise<void> {
  await user.type(screen.getByLabelText("Username"), "Ana");
  await user.type(screen.getByLabelText("Display name"), "Ana Pérez");
  await user.type(screen.getByLabelText("Password"), PASSWORD);
  await user.type(screen.getByLabelText("Repeat the password"), repeat);
  await next(user);
}

describe("SetupPage", () => {
  it("walks through every step and signs the admin in", async () => {
    const user = userEvent.setup();
    const fake = firstRun();
    renderApp("/setup", fake);
    await toAccount(user);
    expect(screen.getByText("Step 4 of 6")).toBeInTheDocument();
    await fillAccount(user);

    expect(
      await screen.findByRole("heading", { name: "Store your recovery key" })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Recovery key")).toHaveTextContent(
      TEST_RECOVERY_KEY
    );
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(fake.api.clipboard.writeRecoveryKey).toHaveBeenCalledWith(
      TEST_RECOVERY_KEY.replaceAll("-", "")
    );
    expect(await screen.findByText("Recovery key copied.")).toBeVisible();

    await user.click(
      screen.getByRole("checkbox", {
        name: "I have stored my recovery key in a safe place.",
      })
    );
    await user.type(screen.getByLabelText("Group 2"), GROUP_2.toLowerCase());
    await user.type(screen.getByLabelText("Group 4"), GROUP_4);
    await user.click(screen.getByRole("button", { name: "Finish setup" }));

    expect(
      await screen.findByRole("heading", { name: "Spendfold is ready" })
    ).toBeInTheDocument();
    expect(fake.api.setup.complete).toHaveBeenCalledWith({
      currency: "USD",
      admin: {
        username: "ana",
        displayName: "Ana Pérez",
        password: PASSWORD,
      },
      confirmation: [GROUP_2.toLowerCase(), GROUP_4],
    });
    await user.click(
      screen.getByRole("button", { name: "Start using Spendfold" })
    );
    expect(
      await screen.findByRole("heading", { name: "Dashboard" })
    ).toBeInTheDocument();
  });

  it("opens the account step without errors", async () => {
    const user = userEvent.setup();
    renderApp("/setup", firstRun());
    await toAccount(user);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Username")).toHaveAttribute(
      "aria-invalid",
      "false"
    );
  });

  it("applies the language and theme at once", async () => {
    const user = userEvent.setup();
    const fake = firstRun();
    renderApp("/setup", fake);
    await user.click(await screen.findByRole("radio", { name: "Español" }));
    expect(fake.api.preferences.update).toHaveBeenCalledWith({
      language: "es",
    });
    expect(
      await screen.findByRole("heading", { name: "Elige tu idioma" })
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.click(await screen.findByRole("radio", { name: "Oscuro" }));
    expect(fake.api.preferences.update).toHaveBeenCalledWith({
      theme: "dark",
    });
    await user.click(screen.getByRole("button", { name: "Atrás" }));
    expect(
      await screen.findByRole("heading", { name: "Elige tu idioma" })
    ).toBeInTheDocument();
  });

  it("picks the currency from the list", async () => {
    const user = userEvent.setup();
    const fake = firstRun();
    renderApp("/setup", fake);
    await screen.findByRole("heading", { name: "Choose your language" });
    await next(user);
    await next(user);
    const trigger = await screen.findByRole("combobox", { name: "Currency" });
    expect(trigger).toHaveTextContent("USD — US Dollar");
    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "EUR — Euro" }));
    expect(trigger).toHaveTextContent("EUR — Euro");
    await next(user);
    await fillAccount(user);
    await screen.findByRole("heading", { name: "Store your recovery key" });
    await user.click(screen.getByRole("checkbox"));
    await user.type(screen.getByLabelText("Group 2"), GROUP_2);
    await user.type(screen.getByLabelText("Group 4"), GROUP_4);
    await user.click(screen.getByRole("button", { name: "Finish setup" }));
    await screen.findByRole("heading", { name: "Spendfold is ready" });
    expect(fake.api.setup.complete).toHaveBeenCalledWith(
      expect.objectContaining({ currency: "EUR" })
    );
  });

  it("checks the account before asking main for a key", async () => {
    const user = userEvent.setup();
    const fake = firstRun();
    renderApp("/setup", fake);
    await toAccount(user);
    await fillAccount(user, "something else entirely");
    expect(
      await screen.findByText("The passwords don't match.")
    ).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Username"));
    await user.type(screen.getByLabelText("Username"), "anaperez1");
    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "ANAPEREZ1");
    await user.clear(screen.getByLabelText("Repeat the password"));
    await user.type(screen.getByLabelText("Repeat the password"), "ANAPEREZ1");
    await next(user);
    expect(
      await screen.findByText("Use at least 12 characters.")
    ).toBeInTheDocument();
    expect(fake.api.setup.prepare).not.toHaveBeenCalled();
  });

  it("refuses the username as the password", async () => {
    const user = userEvent.setup();
    renderApp("/setup", firstRun());
    await toAccount(user);
    await user.type(screen.getByLabelText("Username"), "longusername");
    await user.type(screen.getByLabelText("Display name"), "Ana");
    await user.type(screen.getByLabelText("Password"), "LongUserName");
    await user.type(
      screen.getByLabelText("Repeat the password"),
      "LongUserName"
    );
    await next(user);
    expect(
      await screen.findByText("The password can't be the username.")
    ).toBeInTheDocument();
  });

  it("insists on the stored box and the right groups", async () => {
    const user = userEvent.setup();
    const fake = firstRun();
    renderApp("/setup", fake);
    await toAccount(user);
    await fillAccount(user);
    await screen.findByRole("heading", { name: "Store your recovery key" });
    await user.type(screen.getByLabelText("Group 2"), "ZZZZ");
    await user.click(screen.getByRole("button", { name: "Finish setup" }));
    expect(
      await screen.findByText("Confirm that you have stored the recovery key.")
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("This doesn't match that group of the recovery key.")
    ).toHaveLength(2);
    expect(fake.api.setup.complete).not.toHaveBeenCalled();
    await user.click(screen.getByRole("checkbox"));
    expect(
      screen.queryByText("Confirm that you have stored the recovery key.")
    ).not.toBeInTheDocument();
  });

  it("keeps the account when going back, and asks for a new key", async () => {
    const user = userEvent.setup();
    const fake = firstRun();
    renderApp("/setup", fake);
    await toAccount(user);
    await fillAccount(user);
    await screen.findByRole("heading", { name: "Store your recovery key" });
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText("Username")).toHaveValue("ana");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.type(screen.getByLabelText("Repeat the password"), PASSWORD);
    await next(user);
    await screen.findByRole("heading", { name: "Store your recovery key" });
    expect(fake.api.setup.prepare).toHaveBeenCalledTimes(2);
  });

  it("shows when main refuses to prepare or to finish", async () => {
    const user = userEvent.setup();
    const fake = firstRun();
    vi.mocked(fake.api.setup.prepare).mockResolvedValueOnce({
      ok: false,
      error: { code: "SPF-3008" },
    });
    vi.mocked(fake.api.setup.complete).mockResolvedValueOnce({
      ok: false,
      error: { code: "SPF-1001" },
    });
    renderApp("/setup", fake);
    await toAccount(user);
    await fillAccount(user);
    expect(
      await screen.findByText("Spendfold is already set up. Sign in instead.")
    ).toBeInTheDocument();
    await next(user);
    await screen.findByRole("heading", { name: "Store your recovery key" });
    await user.click(screen.getByRole("checkbox"));
    await user.type(screen.getByLabelText("Group 2"), GROUP_2);
    await user.type(screen.getByLabelText("Group 4"), GROUP_4);
    await user.click(screen.getByRole("button", { name: "Finish setup" }));
    expect(
      await screen.findByText(/The data file could not be opened/u)
    ).toBeInTheDocument();
  });

  it("reports a key that could not be copied", async () => {
    const user = userEvent.setup();
    const fake = firstRun();
    vi.mocked(fake.api.clipboard.writeRecoveryKey).mockResolvedValue({
      ok: false,
      error: { code: "SPF-9001" },
    });
    renderApp("/setup", fake);
    await toAccount(user);
    await fillAccount(user);
    await screen.findByRole("heading", { name: "Store your recovery key" });
    await user.click(screen.getByRole("button", { name: "Copy" }));
    // The toast and its live-region announcement.
    expect(
      await screen.findAllByText("The recovery key could not be copied.")
    ).not.toHaveLength(0);
  });
});

describe("currencyLabel", () => {
  it("names a currency in the UI language, or shows the bare code", () => {
    expect(currencyLabel("EUR", "es")).toBe("EUR — euro");
    expect(currencyLabel("XTS", "en")).toBe("XTS — Testing Currency Code");
    expect(currencyLabel("ZZZ", "en")).toBe("ZZZ");
  });
});
