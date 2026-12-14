import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubSpendfold, unlocked } from "@/test/fake-api.ts";
import { renderApp } from "@/test/render-app.tsx";

import type { IFakeApi } from "@/test/fake-api.ts";
import type { FamilyRow } from "@shared/schemas/family.ts";

afterEach(() => {
  window.location.hash = "";
});

const HOGAR: FamilyRow = {
  id: 1,
  name: "Hogar",
  description: "Casa y servicios",
  classCount: 2,
  expenseCount: 1234,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};
const OCIO: FamilyRow = {
  ...HOGAR,
  id: 2,
  name: "Ocio",
  description: null,
  classCount: 0,
  expenseCount: 0,
};

type User = ReturnType<typeof userEvent.setup>;

function withFamilies(
  rows: readonly FamilyRow[] = [HOGAR, OCIO],
  total = rows.length,
  role: "ADMIN" | "VIEWER" = "ADMIN"
): IFakeApi {
  const fake = stubSpendfold({ session: unlocked({ role }) });
  vi.mocked(fake.api.families.list).mockImplementation((query) =>
    Promise.resolve({
      ok: true,
      data: {
        rows: [...rows],
        total,
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 25,
      },
    })
  );
  return fake;
}

async function openAction(
  user: User,
  name: string,
  action: string
): Promise<void> {
  await user.click(
    await screen.findByRole("button", { name: `Actions for ${name}` })
  );
  await user.click(await screen.findByRole("menuitem", { name: action }));
}

function lastQuery(fake: IFakeApi): unknown {
  return vi.mocked(fake.api.families.list).mock.lastCall?.[0];
}

describe("FamiliesPage", () => {
  it("lists families with their counts and description", async () => {
    renderApp("/families", withFamilies());
    expect(
      await screen.findByRole("heading", { name: "Families" })
    ).toBeInTheDocument();
    const row = (await screen.findByRole("cell", { name: "Hogar" })).closest(
      "tr"
    );
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText("1,234")).toBeVisible();
    expect(
      within(row as HTMLElement).getByText("Casa y servicios")
    ).toBeVisible();
    expect(screen.getByText("Showing 1–2 of 2")).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute(
      "aria-sort",
      "ascending"
    );
  });

  it("shows loading, then an error with a retry", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    vi.mocked(fake.api.families.list).mockResolvedValueOnce({
      ok: false,
      error: { code: "SPF-1001" },
    });
    renderApp("/families", fake);
    expect(screen.getByRole("status")).toHaveTextContent("Loading families…");
    expect(
      await screen.findByText(/The data file could not be opened/u)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("cell", { name: "Hogar" })).toBeVisible();
  });

  it("says when there are no families, and who can create them", async () => {
    renderApp("/families", withFamilies([], 0, "VIEWER"));
    expect(await screen.findByText("No families yet")).toBeVisible();
    expect(
      screen.getByText("An editor or an administrator can create them.")
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "New family" })
    ).not.toBeInTheDocument();
  });

  it("invites an editor to create the first family", async () => {
    renderApp("/families", withFamilies([], 0));
    expect(await screen.findByText(/Create the first one/u)).toBeVisible();
  });

  it("searches after typing pauses, and says when nothing matches", async () => {
    const user = userEvent.setup();
    const fake = withFamilies([], 0);
    renderApp("/families?search=zz", fake);
    expect(await screen.findByText("Nothing matches")).toBeVisible();
    const search = screen.getByRole("searchbox", { name: "Search families" });
    expect(search).toHaveValue("zz");
    await user.clear(search);
    await user.type(search, "hog");
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ search: "hog" });
    });
  });

  it("sorts by a column and reverses it", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    renderApp("/families", fake);
    await user.click(await screen.findByRole("button", { name: "Classes" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        sort: "classCount",
        direction: "asc",
      });
    });
    await user.click(screen.getByRole("button", { name: "Classes" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({
        sort: "classCount",
        direction: "desc",
      });
    });
    expect(
      screen.getByRole("columnheader", { name: "Classes" })
    ).toHaveAttribute("aria-sort", "descending");
    await user.click(screen.getByRole("button", { name: "Name" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ sort: "name", direction: "asc" });
    });
  });

  it("pages forward and back and changes the page size", async () => {
    const user = userEvent.setup();
    const fake = withFamilies([HOGAR], 60);
    renderApp("/families", fake);
    const previous = await screen.findByRole("button", {
      name: "Previous page",
    });
    expect(previous).toBeDisabled();
    expect(screen.getByText("Page 1 of 3")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(await screen.findByText("Page 2 of 3")).toBeVisible();
    expect(screen.getByText("Showing 26–50 of 60")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Previous page" }));
    expect(await screen.findByText("Page 1 of 3")).toBeVisible();
    await user.click(screen.getByRole("combobox", { name: "Rows per page" }));
    await user.click(await screen.findByRole("option", { name: "50" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ page: 1, pageSize: 50 });
    });
    expect(await screen.findByText("Page 1 of 2")).toBeVisible();
  });

  it("falls back to the defaults for an invalid address", async () => {
    const fake = withFamilies();
    renderApp("/families?sort=evil&page=x", fake);
    await screen.findByRole("cell", { name: "Hogar" });
    expect(lastQuery(fake)).toStrictEqual({
      sort: "name",
      direction: "asc",
      page: 1,
      pageSize: 25,
    });
  });

  it("creates a family", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    vi.mocked(fake.api.families.create).mockResolvedValue({
      ok: true,
      data: OCIO,
    });
    renderApp("/families", fake);
    await user.click(await screen.findByRole("button", { name: "New family" }));
    const dialog = await screen.findByRole("dialog", { name: "New family" });
    await user.click(
      within(dialog).getByRole("button", { name: "Create family" })
    );
    expect(
      await within(dialog).findByText("Fill in this field.")
    ).toBeVisible();
    await user.type(within(dialog).getByLabelText("Name"), " Ocio ");
    await user.click(
      within(dialog).getByRole("button", { name: "Create family" })
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "New family" })
      ).not.toBeInTheDocument();
    });
    expect(fake.api.families.create).toHaveBeenCalledWith({
      name: "Ocio",
      description: null,
    });
    expect(await screen.findAllByText("Ocio was created.")).not.toHaveLength(0);
  });

  it("shows why a name was refused, and keeps the dialog open", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    vi.mocked(fake.api.families.create).mockResolvedValue({
      ok: false,
      error: { code: "SPF-2004" },
    });
    renderApp("/families", fake);
    await user.click(await screen.findByRole("button", { name: "New family" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Name"), "HOGAR");
    await user.type(
      within(dialog).getByLabelText("Description"),
      "x".repeat(501)
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Create family" })
    );
    expect(
      await within(dialog).findByText("Use at most 500 characters.")
    ).toBeVisible();
    await user.clear(within(dialog).getByLabelText("Description"));
    await user.click(
      within(dialog).getByRole("button", { name: "Create family" })
    );
    expect(
      await within(dialog).findByText(/A family with this name already exists/u)
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("edits a family", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    vi.mocked(fake.api.families.update).mockResolvedValue({
      ok: true,
      data: { ...HOGAR, name: "Casa" },
    });
    renderApp("/families", fake);
    await openAction(user, "Hogar", "Edit");
    const dialog = await screen.findByRole("dialog", { name: "Edit Hogar" });
    const name = within(dialog).getByLabelText("Name");
    expect(name).toHaveValue("Hogar");
    await user.clear(name);
    await user.type(name, "Casa");
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" })
    );
    await waitFor(() => {
      expect(fake.api.families.update).toHaveBeenCalledWith({
        id: 1,
        name: "Casa",
        description: "Casa y servicios",
      });
    });
    expect(await screen.findAllByText("Casa was saved.")).not.toHaveLength(0);
  });

  it("deletes an unused family after confirming", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    renderApp("/families", fake);
    await openAction(user, "Ocio", "Delete");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Ocio?",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Delete family" })
    );
    await waitFor(() => {
      expect(fake.api.families.delete).toHaveBeenCalledWith({ id: 2 });
    });
    expect(await screen.findAllByText("Ocio was deleted.")).not.toHaveLength(0);
  });

  it("explains why a family with classes cannot be deleted", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    renderApp("/families", fake);
    await openAction(user, "Hogar", "Delete");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Hogar can't be deleted",
    });
    expect(within(dialog).getByText(/It still has 2 classes/u)).toBeVisible();
    expect(
      within(dialog).queryByRole("button", { name: "Delete family" })
    ).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(fake.api.families.delete).not.toHaveBeenCalled();
  });

  it("shows a failed delete in the dialog", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    vi.mocked(fake.api.families.delete).mockResolvedValue({
      ok: false,
      error: { code: "SPF-2006" },
    });
    renderApp("/families", fake);
    await openAction(user, "Ocio", "Delete");
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Delete family" })
    );
    expect(
      await within(dialog).findByText(/This family still has classes/u)
    ).toBeVisible();
  });

  it("lets a viewer open a family's classes but not change it", async () => {
    const user = userEvent.setup();
    renderApp("/families", withFamilies([HOGAR], 1, "VIEWER"));
    await user.click(
      await screen.findByRole("button", { name: "Actions for Hogar" })
    );
    expect(await screen.findAllByRole("menuitem")).toHaveLength(1);
    await user.click(screen.getByRole("menuitem", { name: "View classes" }));
    expect(
      await screen.findByRole("heading", { name: "Classes" })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe("#/classes?familyId=1");
  });

  it("exports the list as CSV", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    renderApp("/families?search=ho&sort=expenseCount&direction=desc", fake);
    const exportButton = await screen.findByRole("button", {
      name: "Export CSV",
    });
    await user.click(exportButton);
    expect(
      await screen.findAllByText("The CSV file was saved.")
    ).not.toHaveLength(0);
    expect(fake.api.families.exportCsv).toHaveBeenCalledWith({
      search: "ho",
      sort: "expenseCount",
      direction: "desc",
    });
  });

  it("disables the export while main asks where to save", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    vi.mocked(fake.api.families.exportCsv).mockReturnValue(
      new Promise(() => undefined)
    );
    renderApp("/families", fake);
    const exportButton = await screen.findByRole("button", {
      name: "Export CSV",
    });
    await user.click(exportButton);
    expect(exportButton).toBeDisabled();
  });

  it("says nothing when the save dialog is cancelled, and shows a failure", async () => {
    const user = userEvent.setup();
    const fake = withFamilies();
    vi.mocked(fake.api.families.exportCsv)
      .mockResolvedValueOnce({ ok: true, data: { saved: false } })
      .mockResolvedValueOnce({ ok: false, error: { code: "SPF-4001" } });
    renderApp("/families", fake);
    const exportButton = await screen.findByRole("button", {
      name: "Export CSV",
    });
    await user.click(exportButton);
    await waitFor(() => {
      expect(fake.api.families.exportCsv).toHaveBeenCalledTimes(1);
    });
    expect(
      screen.queryByText("The CSV file was saved.")
    ).not.toBeInTheDocument();
    await user.click(exportButton);
    expect(
      await screen.findAllByText(/The file could not be saved/u)
    ).not.toHaveLength(0);
  });
});
