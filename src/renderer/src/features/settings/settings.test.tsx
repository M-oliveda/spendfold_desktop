import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PREFERENCES_QUERY_KEY } from "@/app/preferences.ts";
import {
  stubSpendfold,
  TEST_SETTINGS,
  TEST_USER,
  unlocked,
} from "@/test/fake-api.ts";
import { renderApp, renderWithProviders } from "@/test/render-app.tsx";
import { ERROR_CODES } from "@shared/errors.ts";

import { SettingsPage } from "./settings-page.tsx";

import type { IFakeApi } from "@/test/fake-api.ts";
import type { SettingsView } from "@shared/schemas/settings.ts";

afterEach(() => {
  window.location.hash = "";
});

const PASSWORD = "a brand new passphrase";

function withSettings(
  settings: Partial<SettingsView> = {},
  role: "ADMIN" | "VIEWER" = "ADMIN"
): IFakeApi {
  const fake = stubSpendfold({ session: unlocked({ role }) });
  vi.mocked(fake.api.settings.get).mockResolvedValue({
    ok: true,
    data: { ...TEST_SETTINGS, ...settings },
  });
  return fake;
}

function section(name: string): HTMLElement {
  const heading = screen.getByRole("heading", { name, level: 2 });
  const card = heading.closest("[data-slot=card]");
  if (!(card instanceof HTMLElement)) {
    throw new Error(`No section ${name}`);
  }
  return card;
}

describe("SettingsPage", () => {
  it("shows every section to an admin", async () => {
    renderApp("/settings", withSettings());
    expect(
      await screen.findByRole("heading", { name: "App settings" })
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Settings", level: 1 }));
    expect(
      screen.getByText("/home/ana/Documents/Spendfold-local")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Report title")).toHaveValue("Spendfold");
    expect(screen.getByLabelText("Minutes without activity")).toHaveValue("15");
    expect(
      screen.getByText(/This build never checks for updates/u)
    ).toBeInTheDocument();
  });

  it("waits for the preferences before showing the appearance", async () => {
    const fake = withSettings();
    const { queryClient } = renderApp("/settings", fake);
    expect(
      await screen.findByRole("heading", { name: "Appearance" })
    ).toBeInTheDocument();
    vi.mocked(fake.api.preferences.get).mockReturnValue(
      new Promise(() => undefined)
    );
    // The refetch never answers, so the query has no data meanwhile.
    act(() => {
      void queryClient.resetQueries({ queryKey: PREFERENCES_QUERY_KEY });
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Appearance" })
      ).not.toBeInTheDocument();
    });
  });

  it("shows no account section without a session", async () => {
    const fake = stubSpendfold({ session: { status: "locked" } });
    renderWithProviders(<SettingsPage />, fake);
    expect(
      await screen.findByRole("heading", { name: "Data folder" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Change your password" })
    ).not.toBeInTheDocument();
  });

  it("hides the app settings from other roles", async () => {
    renderApp("/settings", withSettings({}, "VIEWER"));
    expect(
      await screen.findByRole("heading", { name: "Data folder" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "App settings" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Backup" })
    ).not.toBeInTheDocument();
  });

  it("says when settings are loading, and retries after an error", async () => {
    const user = userEvent.setup();
    const fake = stubSpendfold();
    vi.mocked(fake.api.settings.get)
      .mockResolvedValueOnce({
        ok: false,
        error: { code: ERROR_CODES.UNEXPECTED },
      })
      .mockReturnValueOnce(new Promise(() => undefined));
    renderApp("/settings", fake);
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Loading settings…")).toBeInTheDocument();
  });

  it("saves the app settings, with auto-lock off", async () => {
    const user = userEvent.setup();
    const fake = withSettings({
      updateCheck: { enabled: true, activeInThisBuild: true },
    });
    vi.mocked(fake.api.settings.update).mockImplementation((patch) =>
      Promise.resolve({
        ok: true,
        data: {
          ...TEST_SETTINGS,
          reportTitle: patch.reportTitle ?? "",
          autoLockMinutes: null,
          updateCheck: { enabled: false, activeInThisBuild: true },
        },
      })
    );
    renderApp("/settings", fake);
    const save = await screen.findByRole("button", { name: "Save settings" });
    expect(save).toBeDisabled();
    expect(screen.getByText(/sends no data about you/u)).toBeInTheDocument();
    const title = screen.getByLabelText("Report title");
    await user.clear(title);
    await user.type(title, "  Home budget ");
    await user.click(
      screen.getByRole("switch", { name: "Lock after inactivity" })
    );
    expect(
      screen.queryByLabelText("Minutes without activity")
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("switch", { name: "Check for updates at startup" })
    );
    await user.click(save);
    expect(await screen.findAllByText("Settings saved.")).not.toHaveLength(0);
    expect(fake.api.settings.update).toHaveBeenCalledWith({
      currency: "USD",
      reportTitle: "Home budget",
      autoLockMinutes: null,
      updateCheck: false,
    });
    expect(screen.getByLabelText("Report title")).toHaveValue("Home budget");
  });

  it("checks the minutes and the title before saving", async () => {
    const user = userEvent.setup();
    const fake = withSettings();
    renderApp("/settings", fake);
    const minutes = await screen.findByLabelText("Minutes without activity");
    await user.clear(minutes);
    await user.type(minutes, "500");
    await user.clear(screen.getByLabelText("Report title"));
    await user.click(screen.getByRole("button", { name: "Save settings" }));
    expect(
      await screen.findByText("Enter whole minutes from 1 to 120.")
    ).toBeInTheDocument();
    expect(minutes).toHaveAttribute("aria-invalid", "true");
    expect(fake.api.settings.update).not.toHaveBeenCalled();
  });

  it("saves a new auto-lock time", async () => {
    const user = userEvent.setup();
    const fake = withSettings({ autoLockMinutes: null });
    vi.mocked(fake.api.settings.update).mockResolvedValue({
      ok: true,
      data: { ...TEST_SETTINGS, autoLockMinutes: 30 },
    });
    renderApp("/settings", fake);
    await user.click(
      await screen.findByRole("switch", { name: "Lock after inactivity" })
    );
    const minutes = screen.getByLabelText("Minutes without activity");
    await user.clear(minutes);
    await user.type(minutes, "30");
    await user.click(screen.getByRole("button", { name: "Save settings" }));
    await waitFor(() => {
      expect(fake.api.settings.update).toHaveBeenCalledWith(
        expect.objectContaining({ autoLockMinutes: 30 })
      );
    });
  });

  it("locks the currency once expenses exist and shows a failed save", async () => {
    const user = userEvent.setup();
    const fake = withSettings({ currencyLocked: true });
    vi.mocked(fake.api.settings.update).mockResolvedValue({
      ok: false,
      error: { code: ERROR_CODES.CURRENCY_IN_USE },
    });
    renderApp("/settings", fake);
    expect(
      await screen.findByText(
        /The currency cannot change because expenses exist: their amounts are stored in it/u
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Currency" })).toHaveAttribute(
      "data-disabled"
    );
    await user.type(screen.getByLabelText("Report title"), "!");
    await user.click(screen.getByRole("button", { name: "Save settings" }));
    expect(await screen.findByText(/smallest unit/u)).toBeInTheDocument();
  });

  it("opens the data folder, and shows when it cannot", async () => {
    const user = userEvent.setup();
    const fake = withSettings({}, "VIEWER");
    vi.mocked(fake.api.settings.openDataFolder)
      .mockResolvedValueOnce({ ok: true, data: null })
      .mockResolvedValueOnce({
        ok: false,
        error: { code: ERROR_CODES.UNEXPECTED },
      });
    renderApp("/settings", fake);
    const open = await screen.findByRole("button", {
      name: "Open data folder",
    });
    await user.click(open);
    await waitFor(() => {
      expect(fake.api.settings.openDataFolder).toHaveBeenCalledOnce();
    });
    await user.click(open);
    expect(
      await within(section("Data folder")).findByRole("alert")
    ).toBeInTheDocument();
  });

  it("changes the theme and the language", async () => {
    const user = userEvent.setup();
    const fake = withSettings();
    renderApp("/settings", fake);
    await user.click(await screen.findByRole("combobox", { name: "Theme" }));
    await user.click(await screen.findByRole("option", { name: "Dark" }));
    await user.click(screen.getByRole("combobox", { name: "Language" }));
    await user.click(await screen.findByRole("option", { name: "Español" }));
    await waitFor(() => {
      expect(fake.api.preferences.update).toHaveBeenCalledWith({
        language: "es",
      });
    });
    expect(fake.api.preferences.update).toHaveBeenCalledWith({
      theme: "dark",
    });
  });

  it("changes the password and clears the form", async () => {
    const user = userEvent.setup();
    const fake = withSettings();
    vi.mocked(fake.api.auth.changePassword).mockResolvedValue({
      ok: true,
      data: TEST_USER,
    });
    renderApp("/settings", fake);
    await screen.findByRole("heading", { name: "Change your password" });
    const form = section("Change your password");
    await user.type(
      within(form).getByLabelText("Current password"),
      "my old passphrase"
    );
    await user.type(within(form).getByLabelText("New password"), PASSWORD);
    await user.type(
      within(form).getByLabelText("Repeat the password"),
      PASSWORD
    );
    await user.click(
      within(form).getByRole("button", { name: "Save password" })
    );
    expect(
      await screen.findAllByText("Your password was changed.")
    ).not.toHaveLength(0);
    await waitFor(() => {
      expect(
        within(section("Change your password")).getByLabelText(
          "Current password"
        )
      ).toHaveValue("");
    });
  });
});

const STAGED = {
  canceled: false,
  token: "a".repeat(32),
  createdAt: "2026-12-14T10:00:00.000Z",
  appVersion: "1.2.3",
  sizeBytes: 12_345_678,
} as const;

describe("BackupSection", () => {
  it("exports a backup and says when it is saved", async () => {
    const user = userEvent.setup();
    const fake = withSettings();
    let answer: (saved: boolean) => void = () => undefined;
    vi.mocked(fake.api.backup.export).mockReturnValueOnce(
      new Promise((resolve) => {
        answer = (saved) => {
          resolve({ ok: true, data: { saved } });
        };
      })
    );
    renderApp("/settings", fake);
    await user.click(
      await screen.findByRole("button", { name: "Export backup…" })
    );
    expect(await screen.findByText(/Writing the backup/u)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Import backup…" })
    ).toBeDisabled();
    answer(true);
    expect(await screen.findByText("Backup saved")).toBeInTheDocument();

    // Cancelled in the dialog: nothing to say.
    vi.mocked(fake.api.backup.export).mockResolvedValueOnce({
      ok: true,
      data: { saved: false },
    });
    vi.mocked(fake.api.backup.export).mockResolvedValueOnce({
      ok: false,
      error: { code: ERROR_CODES.EXPORT_WRITE_FAILED },
    });
    await user.click(screen.getByRole("button", { name: "Export backup…" }));
    await user.click(screen.getByRole("button", { name: "Export backup…" }));
    expect(
      await screen.findByText(/The file could not be saved/u)
    ).toBeInTheDocument();
  });

  it("reports a file that is not a backup, and nothing when cancelled", async () => {
    const user = userEvent.setup();
    const fake = withSettings();
    vi.mocked(fake.api.backup.inspect).mockResolvedValueOnce({
      ok: false,
      error: { code: ERROR_CODES.BACKUP_INVALID },
    });
    renderApp("/settings", fake);
    await user.click(
      await screen.findByRole("button", { name: "Import backup…" })
    );
    expect(
      await screen.findByText("This file is not a Spendfold backup.")
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Import backup…" }));
    await waitFor(() => {
      expect(
        screen.queryByText("This file is not a Spendfold backup.")
      ).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("imports with an administrator of the backup", async () => {
    const user = userEvent.setup();
    const fake = withSettings();
    let staged: () => void = () => undefined;
    vi.mocked(fake.api.backup.inspect).mockReturnValueOnce(
      new Promise((resolve) => {
        staged = () => {
          resolve({ ok: true, data: STAGED });
        };
      })
    );
    vi.mocked(fake.api.backup.import)
      .mockResolvedValueOnce({
        ok: false,
        error: { code: ERROR_CODES.BACKUP_ACCOUNT_NOT_ADMIN },
      })
      .mockReturnValueOnce(new Promise(() => undefined));
    renderApp("/settings", fake);
    await user.click(
      await screen.findByRole("button", { name: "Import backup…" })
    );
    expect(await screen.findByText("Checking the backup…")).toBeInTheDocument();
    staged();
    const dialog = await screen.findByRole("dialog", {
      name: "Import this backup?",
    });
    expect(within(dialog).getByText("1.2.3")).toBeInTheDocument();
    expect(within(dialog).getByText("12.3 MB")).toBeInTheDocument();
    expect(
      within(dialog).getByText(/ending in \.previous/u)
    ).toBeInTheDocument();

    const submit = within(dialog).getByRole("button", {
      name: "Replace data with backup",
    });
    await user.click(submit);
    expect(fake.api.backup.import).not.toHaveBeenCalled();
    await user.type(
      within(dialog).getByLabelText("Administrator's username in the backup"),
      " Ana "
    );
    await user.type(
      within(dialog).getByLabelText("Administrator's password in the backup"),
      PASSWORD
    );
    await user.click(submit);
    expect(
      await within(dialog).findByText(
        "That account is not an active administrator in the backup."
      )
    ).toBeInTheDocument();
    expect(fake.api.backup.import).toHaveBeenCalledWith({
      token: STAGED.token,
      username: "ana",
      password: PASSWORD,
    });
    expect(
      within(dialog).getByLabelText("Administrator's password in the backup")
    ).toHaveValue("");

    await user.type(
      within(dialog).getByLabelText("Administrator's password in the backup"),
      PASSWORD
    );
    await user.click(submit);
    expect(
      await within(dialog).findByText(/Importing the backup/u)
    ).toBeInTheDocument();
    // While it imports, the dialog stays.
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(fake.api.backup.discard).not.toHaveBeenCalled();
  });

  it("forgets the staged backup when the dialog closes", async () => {
    const user = userEvent.setup();
    const fake = withSettings();
    vi.mocked(fake.api.backup.inspect).mockResolvedValue({
      ok: true,
      data: STAGED,
    });
    renderApp("/settings", fake);
    await user.click(
      await screen.findByRole("button", { name: "Import backup…" })
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(fake.api.backup.discard).toHaveBeenCalledWith({
      token: STAGED.token,
    });
  });
});
