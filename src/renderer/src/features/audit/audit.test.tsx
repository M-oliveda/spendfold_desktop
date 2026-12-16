import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubSpendfold, unlocked } from "@/test/fake-api.ts";
import { renderApp } from "@/test/render-app.tsx";
import { periodRange, toLocalIsoDate } from "@shared/dates.ts";
import { ERROR_CODES } from "@shared/errors.ts";

import type { IFakeApi } from "@/test/fake-api.ts";
import type { AuditRow } from "@shared/schemas/audit.ts";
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
  lastLoginAt: null,
  createdAt: "2026-12-01T00:00:00.000Z",
};

const EVENTS: AuditRow[] = [
  {
    id: 2,
    at: "2026-12-15T10:00:00.000Z",
    action: "LOGIN",
    entity: "user",
    entityId: 1,
    userId: 1,
    userName: "Ana Pérez",
  },
  {
    id: 1,
    at: "2026-12-14T09:00:00.000Z",
    action: "IMPORT",
    entity: "backup",
    entityId: null,
    userId: null,
    userName: null,
  },
];

function withEvents(rows: AuditRow[] = EVENTS, total = rows.length): IFakeApi {
  const fake = stubSpendfold();
  vi.mocked(fake.api.users.list).mockResolvedValue({ ok: true, data: [ANA] });
  vi.mocked(fake.api.audit.list).mockImplementation((query) =>
    Promise.resolve({
      ok: true,
      data: {
        rows,
        total,
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 25,
      },
    })
  );
  return fake;
}

const THIS_MONTH = periodRange("thisMonth", toLocalIsoDate(new Date()));

describe("AuditPage", () => {
  it("lists this month's events newest first, in words", async () => {
    const fake = withEvents();
    renderApp("/audit", fake);
    expect(
      await screen.findByRole("cell", { name: "Signed in" })
    ).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Imported" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Backup" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Spendfold" })).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Date and time" })
    ).toHaveAttribute("aria-sort", "descending");
    expect(fake.api.audit.list).toHaveBeenCalledWith({
      ...THIS_MONTH,
      userId: undefined,
      action: undefined,
      entity: undefined,
      sortDirection: "desc",
      page: 1,
      pageSize: 25,
    });
  });

  it("filters by account, action and entity, and sorts oldest first", async () => {
    const user = userEvent.setup();
    const fake = withEvents();
    renderApp("/audit", fake);
    await user.click(await screen.findByRole("combobox", { name: "Account" }));
    await user.click(await screen.findByRole("option", { name: "Ana Pérez" }));
    await user.click(screen.getByRole("combobox", { name: "Action" }));
    await user.click(await screen.findByRole("option", { name: "Signed in" }));
    await user.click(screen.getByRole("combobox", { name: "Item" }));
    await user.click(await screen.findByRole("option", { name: "Password" }));
    await user.click(screen.getByRole("button", { name: /Date and time/u }));
    await waitFor(() => {
      expect(fake.api.audit.list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          userId: 1,
          action: "LOGIN",
          entity: "user_password",
          sortDirection: "asc",
        })
      );
    });
    await user.click(screen.getByRole("combobox", { name: "Account" }));
    await user.click(
      await screen.findByRole("option", { name: "All accounts" })
    );
    await user.click(screen.getByRole("combobox", { name: "Action" }));
    await user.click(
      await screen.findByRole("option", { name: "All actions" })
    );
    await user.click(screen.getByRole("combobox", { name: "Item" }));
    await user.click(await screen.findByRole("option", { name: "All items" }));
    await waitFor(() => {
      expect(fake.api.audit.list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          userId: undefined,
          action: undefined,
          entity: undefined,
        })
      );
    });
  });

  it("pages and exports the filters without the page", async () => {
    const user = userEvent.setup();
    const fake = withEvents(EVENTS, 60);
    renderApp("/audit", fake);
    await user.click(await screen.findByRole("button", { name: "Next page" }));
    await waitFor(() => {
      expect(fake.api.audit.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 })
      );
    });
    await user.click(screen.getByRole("combobox", { name: "Rows per page" }));
    await user.click(await screen.findByRole("option", { name: "50" }));
    await user.click(screen.getByRole("button", { name: "Export CSV" }));
    await waitFor(() => {
      expect(fake.api.audit.exportCsv).toHaveBeenCalledWith({
        ...THIS_MONTH,
        userId: undefined,
        action: undefined,
        entity: undefined,
        sortDirection: "desc",
      });
    });
  });

  it("shows the empty and error states", async () => {
    const user = userEvent.setup();
    const fake = withEvents([]);
    vi.mocked(fake.api.users.list).mockResolvedValue({
      ok: false,
      error: { code: ERROR_CODES.UNEXPECTED },
    });
    const { unmount } = renderApp("/audit", fake);
    expect(await screen.findByText("No events")).toBeInTheDocument();
    unmount();

    vi.mocked(fake.api.audit.list)
      .mockResolvedValueOnce({
        ok: false,
        error: { code: ERROR_CODES.UNEXPECTED },
      })
      .mockReturnValueOnce(new Promise(() => undefined));
    renderApp("/audit", fake);
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("Loading the audit log…")
    ).toBeInTheDocument();
  });

  it("is for admins only", async () => {
    renderApp(
      "/audit",
      stubSpendfold({ session: unlocked({ role: "EDITOR" }) })
    );
    expect(
      await screen.findByRole("heading", { name: "Page not found" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Audit log" })).toBeNull();
  });
});
