import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubSpendfold, unlocked } from "@/test/fake-api.ts";
import { renderApp } from "@/test/render-app.tsx";

import type { IFakeApi } from "@/test/fake-api.ts";
import type { ClassRow } from "@shared/schemas/class.ts";
import type { FamilyOption } from "@shared/schemas/family.ts";

afterEach(() => {
  window.location.hash = "";
});

const FAMILIES: FamilyOption[] = [
  { id: 1, name: "Hogar" },
  { id: 2, name: "Ocio" },
];
const LUZ: ClassRow = {
  id: 10,
  name: "Luz",
  description: "Factura",
  familyId: 1,
  familyName: "Hogar",
  expenseCount: 3,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};
const CINE: ClassRow = {
  ...LUZ,
  id: 11,
  name: "Cine",
  description: null,
  familyId: 2,
  familyName: "Ocio",
  expenseCount: 0,
};

type User = ReturnType<typeof userEvent.setup>;

function withClasses(
  rows: readonly ClassRow[] = [LUZ, CINE],
  options: {
    readonly families?: readonly FamilyOption[];
    readonly role?: "ADMIN" | "VIEWER";
    readonly total?: number;
  } = {}
): IFakeApi {
  const fake = stubSpendfold({
    session: unlocked({ role: options.role ?? "ADMIN" }),
  });
  vi.mocked(fake.api.classes.list).mockImplementation((query) =>
    Promise.resolve({
      ok: true,
      data: {
        rows: [...rows],
        total: options.total ?? rows.length,
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 25,
      },
    })
  );
  vi.mocked(fake.api.families.options).mockResolvedValue({
    ok: true,
    data: [...(options.families ?? FAMILIES)],
  });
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
  return vi.mocked(fake.api.classes.list).mock.lastCall?.[0];
}

describe("ClassesPage", () => {
  it("lists classes with their family and expense count", async () => {
    renderApp("/classes", withClasses());
    const row = (await screen.findByRole("cell", { name: "Luz" })).closest(
      "tr"
    ) as HTMLElement;
    expect(within(row).getByText("Hogar")).toBeVisible();
    expect(within(row).getByText("3")).toBeVisible();
  });

  it("shows loading, then an error with a retry", async () => {
    const user = userEvent.setup();
    const fake = withClasses();
    vi.mocked(fake.api.classes.list).mockResolvedValueOnce({
      ok: false,
      error: { code: "SPF-1001" },
    });
    renderApp("/classes", fake);
    expect(
      screen
        .getAllByRole("status")
        .some((node) => node.textContent.includes("Loading classes…"))
    ).toBe(true);
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("cell", { name: "Luz" })).toBeVisible();
  });

  it("asks for a family first when there is none", async () => {
    const user = userEvent.setup();
    renderApp("/classes", withClasses([], { families: [] }));
    expect(await screen.findByText("Create a family first")).toBeVisible();
    expect(screen.getByRole("button", { name: "New class" })).toBeDisabled();
    await user.click(screen.getByRole("link", { name: "Families" }));
    expect(
      await screen.findByRole("heading", { name: "Families" })
    ).toBeInTheDocument();
  });

  it("says when there are no classes, and who can create them", async () => {
    renderApp("/classes", withClasses([], { role: "VIEWER" }));
    expect(await screen.findByText("No classes yet")).toBeVisible();
    expect(
      screen.getByText("An editor or an administrator can create them.")
    ).toBeVisible();
  });

  it("invites an editor to create the first class", async () => {
    renderApp("/classes", withClasses([]));
    expect(await screen.findByText(/Create the first one/u)).toBeVisible();
  });

  it("filters by family and says when nothing matches", async () => {
    const user = userEvent.setup();
    const fake = withClasses([]);
    renderApp("/classes?familyId=2", fake);
    expect(await screen.findByText("Nothing matches")).toBeVisible();
    expect(lastQuery(fake)).toMatchObject({ familyId: 2 });
    const filter = screen.getByRole("combobox", { name: "Family" });
    await waitFor(() => {
      expect(filter).toHaveTextContent("Ocio");
    });
    await user.click(filter);
    await user.click(
      await screen.findByRole("option", { name: "All families" })
    );
    await waitFor(() => {
      expect(lastQuery(fake)).not.toHaveProperty("familyId");
    });
    await user.click(filter);
    await user.click(await screen.findByRole("option", { name: "Hogar" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ familyId: 1 });
    });
  });

  it("searches, sorts and pages", async () => {
    const user = userEvent.setup();
    const fake = withClasses([LUZ, CINE], { total: 30 });
    renderApp("/classes", fake);
    await user.type(
      await screen.findByRole("searchbox", { name: "Search classes" }),
      "lu"
    );
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ search: "lu" });
    });
    await user.click(screen.getByRole("button", { name: "Family" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ sort: "family", search: "lu" });
    });
    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ page: 2, sort: "family" });
    });
    expect(
      await screen.findByRole("button", { name: "Next page" })
    ).toBeDisabled();
    await user.click(screen.getByRole("combobox", { name: "Rows per page" }));
    await user.click(await screen.findByRole("option", { name: "100" }));
    await waitFor(() => {
      expect(lastQuery(fake)).toMatchObject({ pageSize: 100 });
    });
  });

  it("creates a class in the filtered family", async () => {
    const user = userEvent.setup();
    const fake = withClasses();
    vi.mocked(fake.api.classes.create).mockResolvedValue({
      ok: true,
      data: CINE,
    });
    renderApp("/classes?familyId=2", fake);
    const create = await screen.findByRole("button", { name: "New class" });
    await waitFor(() => {
      expect(create).toBeEnabled();
    });
    await user.click(create);
    const dialog = await screen.findByRole("dialog", { name: "New class" });
    expect(
      within(dialog).getByRole("combobox", { name: "Family" })
    ).toHaveTextContent("Ocio");
    await user.type(within(dialog).getByLabelText("Name"), "Teatro");
    await user.type(within(dialog).getByLabelText("Description"), "Obras");
    await user.click(
      within(dialog).getByRole("button", { name: "Create class" })
    );
    await waitFor(() => {
      expect(fake.api.classes.create).toHaveBeenCalledWith({
        familyId: 2,
        name: "Teatro",
        description: "Obras",
      });
    });
    expect(await screen.findAllByText("Teatro was created.")).not.toHaveLength(
      0
    );
  });

  it("needs a family for a new class", async () => {
    const user = userEvent.setup();
    const fake = withClasses();
    renderApp("/classes", fake);
    const create = await screen.findByRole("button", { name: "New class" });
    await waitFor(() => {
      expect(create).toBeEnabled();
    });
    await user.click(create);
    const dialog = await screen.findByRole("dialog", { name: "New class" });
    expect(
      within(dialog).getByRole("combobox", { name: "Family" })
    ).toHaveTextContent("Choose a family");
    await user.type(within(dialog).getByLabelText("Name"), "Teatro");
    await user.click(
      within(dialog).getByRole("button", { name: "Create class" })
    );
    expect(await within(dialog).findByText("Choose a family.")).toBeVisible();
    expect(fake.api.classes.create).not.toHaveBeenCalled();
  });

  it("moves a class to another family", async () => {
    const user = userEvent.setup();
    const fake = withClasses();
    vi.mocked(fake.api.classes.update).mockResolvedValue({
      ok: true,
      data: { ...LUZ, familyId: 2, familyName: "Ocio" },
    });
    renderApp("/classes", fake);
    await openAction(user, "Luz", "Edit");
    const dialog = await screen.findByRole("dialog", { name: "Edit Luz" });
    expect(
      within(dialog).getByText(/moves the class and its expenses/u)
    ).toBeVisible();
    await user.click(within(dialog).getByRole("combobox", { name: "Family" }));
    await user.click(await screen.findByRole("option", { name: "Ocio" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" })
    );
    await waitFor(() => {
      expect(fake.api.classes.update).toHaveBeenCalledWith({
        id: 10,
        familyId: 2,
        name: "Luz",
        description: "Factura",
      });
    });
    expect(await screen.findAllByText("Luz was saved.")).not.toHaveLength(0);
  });

  it("deletes an unused class and explains why a used one cannot go", async () => {
    const user = userEvent.setup();
    const fake = withClasses();
    renderApp("/classes", fake);
    await openAction(user, "Luz", "Delete");
    const blocked = await screen.findByRole("alertdialog", {
      name: "Luz can't be deleted",
    });
    expect(within(blocked).getByText(/It still has 3 expenses/u)).toBeVisible();
    await user.click(within(blocked).getByRole("button", { name: "Close" }));
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    await openAction(user, "Cine", "Delete");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Cine?",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Delete class" })
    );
    await waitFor(() => {
      expect(fake.api.classes.delete).toHaveBeenCalledWith({ id: 11 });
    });
    expect(await screen.findAllByText("Cine was deleted.")).not.toHaveLength(0);
  });

  it("shows a failed delete in the dialog", async () => {
    const user = userEvent.setup();
    const fake = withClasses();
    vi.mocked(fake.api.classes.delete).mockResolvedValue({
      ok: false,
      error: { code: "SPF-2008" },
    });
    renderApp("/classes", fake);
    await openAction(user, "Cine", "Delete");
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Delete class" })
    );
    expect(
      await within(dialog).findByText(/This item no longer exists/u)
    ).toBeVisible();
  });

  it("is read-only for a viewer, who can still export", async () => {
    const user = userEvent.setup();
    const fake = withClasses([LUZ], { role: "VIEWER" });
    renderApp("/classes?familyId=1", fake);
    await screen.findByRole("cell", { name: "Luz" });
    expect(
      screen.queryByRole("button", { name: "Actions for Luz" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "New class" })
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Export CSV" }));
    await waitFor(() => {
      expect(fake.api.classes.exportCsv).toHaveBeenCalledWith({
        familyId: 1,
        sort: "name",
        direction: "asc",
      });
    });
  });
});
