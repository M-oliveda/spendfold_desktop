import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  LUZ,
  LUZ_DETAIL,
  pdfFile,
  pngFile,
  withExpenses,
} from "@/test/expenses.ts";
import { renderApp } from "@/test/render-app.tsx";
import { MAX_ATTACHMENT_BYTES } from "@shared/attachments.ts";

import type { IFakeApi } from "@/test/fake-api.ts";

// PDF.js draws on a canvas, which jsdom does not have: it is replaced at
// its module boundary, and the tests check what the preview asks of it.
const pdf = vi.hoisted(() => ({ getDocument: vi.fn() }));
vi.mock("pdfjs-dist", () => ({
  getDocument: pdf.getDocument,
  GlobalWorkerOptions: {},
}));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
  default: "pdf.worker.mjs",
}));

const revokeObjectUrl = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 14, 10, 0));
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = revokeObjectUrl;
});

afterEach(() => {
  vi.useRealTimers();
  window.location.hash = "";
  pdf.getDocument.mockReset();
});

type User = ReturnType<typeof userEvent.setup>;

const OPEN_LUZ = "Open the expense of Dec 5, 2026, Luz, $1,234.56";

async function openNew(fake: IFakeApi, user: User): Promise<HTMLElement> {
  renderApp("/expenses", fake);
  await user.click(await screen.findByRole("button", { name: "New expense" }));
  return screen.findByRole("dialog", { name: "New expense" });
}

async function openLuz(fake: IFakeApi, user: User): Promise<HTMLElement> {
  renderApp("/expenses", fake);
  await user.click(await screen.findByRole("button", { name: OPEN_LUZ }));
  const sheet = await screen.findByRole("dialog", { name: "Edit expense" });
  await within(sheet).findByText("factura.png");
  return sheet;
}

/** `value`, or a failed test when it is missing. */
function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error("Missing element");
  }
  return value;
}

function fileInput(sheet: HTMLElement): HTMLInputElement {
  return required(sheet.querySelector<HTMLInputElement>("input[type=file]"));
}

async function chooseClass(
  user: User,
  sheet: HTMLElement,
  name: string
): Promise<void> {
  await user.type(
    within(sheet).getByRole("combobox", { name: "Class" }),
    name.slice(0, 2)
  );
  await user.click(await screen.findByRole("option", { name }));
}

/** A PDF.js document of `pages` pages whose pages draw at once. */
function pdfDocument(pages: number): {
  numPages: number;
  getPage: ReturnType<typeof vi.fn>;
} {
  return {
    numPages: pages,
    getPage: vi.fn(() =>
      Promise.resolve({
        getViewport: () => ({ width: 100, height: 140 }),
        render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
      })
    ),
  };
}

describe("ExpenseSheet: a new expense", () => {
  it("saves the expense with its attachments in one call", async () => {
    const fake = withExpenses();
    vi.mocked(fake.api.expenses.create).mockResolvedValue({
      ok: true,
      data: LUZ_DETAIL,
    });
    const user = userEvent.setup();
    const sheet = await openNew(fake, user);

    expect(
      within(sheet).getByRole("button", { name: "Date, Dec 14, 2026" })
    ).toBeVisible();
    await chooseClass(user, sheet, "Luz");
    const amount = within(sheet).getByRole("textbox", { name: "Amount" });
    await user.type(amount, "1,234.5");
    await user.tab();
    expect(amount).toHaveValue("1,234.50");
    expect(within(sheet).getByText("USD")).toBeVisible();
    await user.type(
      within(sheet).getByRole("textbox", { name: "Receipt number" }),
      " F-9 "
    );
    await user.type(
      within(sheet).getByRole("textbox", { name: "Notes" }),
      "Luz{Enter}de diciembre"
    );
    await user.upload(fileInput(sheet), pngFile("recibo.png"));
    expect(await within(sheet).findByText("recibo.png")).toBeVisible();
    expect(within(sheet).getByText("New")).toBeVisible();

    await user.click(
      within(sheet).getByRole("button", { name: "Add expense" })
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "New expense" })).toBeNull();
    });
    expect(fake.api.expenses.create).toHaveBeenCalledWith({
      classId: 10,
      spentOn: "2026-12-14",
      amountMinor: 123_450,
      receiptNumber: "F-9",
      notes: "Luz\nde diciembre",
      attachments: [
        {
          fileName: "recibo.png",
          content: expect.any(Uint8Array) as Uint8Array,
        },
      ],
    });
    expect(await screen.findByText("The expense was added.")).toBeVisible();
  });

  it("checks the fields before saving", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    const sheet = await openNew(fake, user);
    const submit = within(sheet).getByRole("button", { name: "Add expense" });
    await user.click(submit);
    expect(await within(sheet).findByText("Choose a class.")).toBeVisible();
    expect(within(sheet).getByText("Fill in this field.")).toBeVisible();

    const amount = within(sheet).getByRole("textbox", { name: "Amount" });
    await user.type(amount, "0");
    await user.click(submit);
    expect(
      await within(sheet).findByText("The amount must be more than zero.")
    ).toBeVisible();
    await user.clear(amount);
    await user.type(amount, "1.234");
    await user.tab();
    expect(amount).toHaveValue("1.234");
    await user.click(submit);
    expect(
      await within(sheet).findByText(
        "Type an amount, with no more decimals than the currency has."
      )
    ).toBeVisible();
    await user.type(
      within(sheet).getByRole("textbox", { name: "Receipt number" }),
      "x".repeat(65)
    );
    await user.click(submit);
    expect(
      await within(sheet).findByText("Use at most 64 characters.")
    ).toBeVisible();
    expect(fake.api.expenses.create).not.toHaveBeenCalled();
  });

  it("picks the date in the calendar, weeks starting on the regional day", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    const sheet = await openNew(fake, user);
    await user.click(
      within(sheet).getByRole("button", { name: "Date, Dec 14, 2026" })
    );
    const grid = await screen.findByRole("grid");
    // The weekday row is hidden from assistive technology; en-US starts on Sunday.
    expect(grid.querySelector("thead th")).toHaveTextContent("S");
    await user.click(
      within(grid).getByRole("button", { name: /December 2nd/u })
    );
    expect(
      await within(sheet).findByRole("button", { name: "Date, Dec 2, 2026" })
    ).toBeVisible();
  });

  it("starts with the class the list is filtered by", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    renderApp("/expenses?classId=20", fake);
    await user.click(
      await screen.findByRole("button", { name: "New expense" })
    );
    const sheet = await screen.findByRole("dialog", { name: "New expense" });
    expect(within(sheet).getByRole("combobox", { name: "Class" })).toHaveValue(
      "Cine"
    );
  });

  it("refuses files it cannot attach, and says why", async () => {
    const fake = withExpenses();
    const user = userEvent.setup({ applyAccept: false });
    const sheet = await openNew(fake, user);
    const big = new File([new Uint8Array(MAX_ATTACHMENT_BYTES + 1)], "big.png");
    await user.upload(fileInput(sheet), [
      new File(["GIF89a"], "animation.gif"),
      big,
      ...[1, 2, 3, 4, 5, 6].map((index) =>
        pngFile(`${String(index)}.png`, 40 + index)
      ),
    ]);
    const alert = await within(sheet).findByRole("alert");
    expect(
      within(alert).getByText(
        /^animation\.gif: This type of file can't be attached/u
      )
    ).toBeVisible();
    expect(
      within(alert).getByText(/^big\.png: This file is larger/u)
    ).toBeVisible();
    expect(
      within(alert).getByText(
        /^6\.png: An expense can't have more attachments/u
      )
    ).toBeVisible();
    expect(
      within(sheet).getByText("This expense has as many attachments as it can.")
    ).toBeVisible();
    expect(
      within(sheet).getByRole("button", { name: "Choose files" })
    ).toBeDisabled();

    await user.click(
      within(sheet).getByRole("button", { name: "Remove 1.png" })
    );
    expect(within(sheet).queryByText("1.png")).toBeNull();
    expect(
      within(sheet).getByRole("button", { name: "Choose files" })
    ).toBeEnabled();
  });

  it("takes files dropped on the zone", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    const sheet = await openNew(fake, user);
    const zone = required(
      sheet.querySelector<HTMLElement>("[data-slot=drop-zone]")
    );
    fireEvent.dragOver(zone);
    expect(zone).toHaveAttribute("data-dragging", "true");
    fireEvent.dragLeave(zone);
    expect(zone).toHaveAttribute("data-dragging", "false");
    fireEvent.drop(zone, {
      dataTransfer: { files: [pdfFile("scan.pdf")] },
    });
    expect(await within(sheet).findByText("scan.pdf")).toBeVisible();
    fireEvent.drop(zone, {});
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(1);
  });

  it("previews a chosen image and a chosen PDF before saving", async () => {
    const fake = withExpenses();
    pdf.getDocument.mockReturnValue({
      promise: Promise.resolve(pdfDocument(2)),
      destroy: vi.fn(() => Promise.resolve()),
    });
    const user = userEvent.setup();
    const sheet = await openNew(fake, user);
    await user.upload(fileInput(sheet), [
      pngFile("foto.png"),
      pdfFile("scan.pdf"),
    ]);

    await user.click(
      await within(sheet).findByRole("button", { name: "Preview foto.png" })
    );
    const image = await screen.findByRole("dialog", { name: "foto.png" });
    expect(
      within(image).getByRole("img", { name: "foto.png" })
    ).toHaveAttribute("src", "blob:preview");
    await user.click(within(image).getByRole("button", { name: "Close" }));
    await waitFor(() => {
      expect(revokeObjectUrl).toHaveBeenCalledWith("blob:preview");
    });

    await user.click(
      within(sheet).getByRole("button", { name: "Preview scan.pdf" })
    );
    const document = await screen.findByRole("dialog", { name: "scan.pdf" });
    expect(
      await within(document).findByRole("img", { name: "Page 1 of 2" })
    ).toBeVisible();
    expect(
      within(document).getByRole("img", { name: "Page 2 of 2" })
    ).toBeVisible();
    expect(pdf.getDocument).toHaveBeenCalledWith({
      data: expect.any(Uint8Array) as Uint8Array,
      useWasm: false,
    });
  });
});

describe("ExpenseSheet: an existing expense", () => {
  it("changes the values and the attachments in one save", async () => {
    const fake = withExpenses();
    vi.mocked(fake.api.expenses.update).mockResolvedValue({
      ok: true,
      data: LUZ_DETAIL,
    });
    const user = userEvent.setup();
    const sheet = await openLuz(fake, user);
    const amount = within(sheet).getByRole("textbox", { name: "Amount" });
    expect(amount).toHaveValue("1,234.56");
    await user.clear(amount);
    await user.type(amount, "99");

    const remove = within(sheet).getByRole("button", {
      name: "Remove factura.png",
    });
    await user.click(remove);
    expect(within(sheet).getByText("Will be removed")).toBeVisible();
    await user.click(
      within(sheet).getByRole("button", { name: "Keep factura.png" })
    );
    expect(within(sheet).queryByText("Will be removed")).toBeNull();
    await user.click(
      within(sheet).getByRole("button", { name: "Remove factura.pdf" })
    );
    await user.upload(fileInput(sheet), pngFile("nuevo.png"));
    await within(sheet).findByText("nuevo.png");

    await user.click(
      within(sheet).getByRole("button", { name: "Save changes" })
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Edit expense" })).toBeNull();
    });
    expect(fake.api.expenses.update).toHaveBeenCalledWith({
      id: LUZ.id,
      classId: 10,
      spentOn: "2026-12-05",
      amountMinor: 9900,
      receiptNumber: "F-1",
      notes: "Factura de diciembre",
      addAttachments: [
        {
          fileName: "nuevo.png",
          content: expect.any(Uint8Array) as Uint8Array,
        },
      ],
      removeAttachmentIds: [8],
    });
    expect(await screen.findByText("The expense was saved.")).toBeVisible();
  });

  it("shows what main refused", async () => {
    const fake = withExpenses();
    vi.mocked(fake.api.expenses.update).mockResolvedValue({
      ok: false,
      error: { code: "SPF-4005" },
    });
    const user = userEvent.setup();
    const sheet = await openLuz(fake, user);
    await user.click(
      within(sheet).getByRole("button", { name: "Save changes" })
    );
    expect(
      await within(sheet).findByText(
        "This file is already attached to this expense."
      )
    ).toBeVisible();
  });

  it("previews a saved image and a saved PDF, and reports a PDF it cannot draw", async () => {
    const fake = withExpenses();
    vi.mocked(fake.api.attachments.get).mockImplementation(({ id }) =>
      Promise.resolve({
        ok: true,
        data: {
          ...(LUZ_DETAIL.attachments.find((file) => file.id === id) ??
            LUZ_DETAIL.attachments[0]),
          content: new Uint8Array([1, 2, 3]),
        },
      } as never)
    );
    // Created when PDF.js is called, so the rejection is handled at once.
    pdf.getDocument.mockImplementation(() => ({
      promise: Promise.reject(new Error("bad PDF")),
      destroy: vi.fn(() => Promise.resolve()),
    }));
    const user = userEvent.setup();
    const sheet = await openLuz(fake, user);
    await user.click(
      within(sheet).getByRole("button", { name: "Preview factura.png" })
    );
    const image = await screen.findByRole("dialog", { name: "factura.png" });
    expect(
      await within(image).findByRole("img", { name: "factura.png" })
    ).toBeVisible();
    await user.click(within(image).getByRole("button", { name: "Close" }));

    await user.click(
      within(sheet).getByRole("button", { name: "Preview factura.pdf" })
    );
    const document = await screen.findByRole("dialog", { name: "factura.pdf" });
    expect(
      await within(document).findByText(
        "This PDF can't be shown. Save a copy to open it in another program."
      )
    ).toBeVisible();
  });

  it("stops drawing a PDF that is closed before it is ready", async () => {
    const fake = withExpenses();
    const cancel = vi.fn();
    let pageReady: (page: unknown) => void = () => undefined;
    const lateDocument = {
      numPages: 2,
      getPage: vi.fn((number: number) =>
        number === 1
          ? Promise.resolve({
              getViewport: () => ({ width: 1, height: 1 }),
              render: () => ({
                promise: Promise.reject(new Error("cancelled")),
                cancel,
              }),
            })
          : new Promise((resolve) => {
              pageReady = resolve;
            })
      ),
    };
    pdf.getDocument.mockReturnValue({
      promise: Promise.resolve(lateDocument),
      destroy: vi.fn(() => Promise.resolve()),
    });
    const user = userEvent.setup();
    const sheet = await openNew(fake, user);
    await user.upload(fileInput(sheet), pdfFile("late.pdf"));
    await user.click(
      await within(sheet).findByRole("button", { name: "Preview late.pdf" })
    );
    const document = await screen.findByRole("dialog", { name: "late.pdf" });
    await within(document).findByRole("img", { name: "Page 1 of 2" });
    await user.click(within(document).getByRole("button", { name: "Close" }));
    await waitFor(() => {
      expect(cancel).toHaveBeenCalled();
    });
    pageReady({
      getViewport: () => ({ width: 1, height: 1 }),
      render: vi.fn(),
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "late.pdf" })).toBeNull();
    });
  });

  it("shows a file that failed to load", async () => {
    const fake = withExpenses();
    vi.mocked(fake.api.attachments.get).mockResolvedValue({
      ok: false,
      error: { code: "SPF-2008" },
    });
    const user = userEvent.setup();
    const sheet = await openLuz(fake, user);
    await user.click(
      within(sheet).getByRole("button", { name: "Preview factura.png" })
    );
    const dialog = await screen.findByRole("dialog", { name: "factura.png" });
    expect(
      await within(dialog).findByText(/This item no longer exists/u)
    ).toBeVisible();
  });

  it("saves a copy of an attachment where the user chooses", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    const sheet = await openLuz(fake, user);
    const save = within(sheet).getByRole("button", {
      name: "Save a copy of factura.png",
    });
    await user.click(save);
    expect(fake.api.attachments.saveCopy).toHaveBeenCalledWith({ id: 7 });
    expect(await screen.findByText("The copy was saved.")).toBeVisible();

    vi.mocked(fake.api.attachments.saveCopy).mockResolvedValueOnce({
      ok: true,
      data: { saved: false },
    });
    await user.click(save);
    vi.mocked(fake.api.attachments.saveCopy).mockResolvedValueOnce({
      ok: false,
      error: { code: "SPF-4001" },
    });
    await user.click(save);
    expect(
      (await screen.findAllByText(/The file could not be saved/u)).length
    ).toBeGreaterThan(0);
    expect(fake.api.attachments.saveCopy).toHaveBeenCalledTimes(3);
  });

  it("deletes the expense after confirming", async () => {
    const fake = withExpenses();
    const user = userEvent.setup();
    const sheet = await openLuz(fake, user);
    await user.click(within(sheet).getByRole("button", { name: "Delete" }));
    let confirm = await screen.findByRole("alertdialog", {
      name: "Delete this expense?",
    });
    expect(
      within(confirm).getByText(/its attachments will be deleted/u)
    ).toBeVisible();
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    vi.mocked(fake.api.expenses.delete).mockResolvedValueOnce({
      ok: false,
      error: { code: "SPF-9001" },
    });
    await user.click(within(sheet).getByRole("button", { name: "Delete" }));
    confirm = await screen.findByRole("alertdialog", {
      name: "Delete this expense?",
    });
    await user.click(
      within(confirm).getByRole("button", { name: "Delete expense" })
    );
    expect(
      await within(confirm).findByText(/Something unexpected went wrong/u)
    ).toBeVisible();
    await user.click(
      within(confirm).getByRole("button", { name: "Delete expense" })
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Edit expense" })).toBeNull();
    });
    expect(fake.api.expenses.delete).toHaveBeenLastCalledWith({ id: LUZ.id });
    expect(await screen.findByText("The expense was deleted.")).toBeVisible();
  });

  it("shows an expense that failed to load", async () => {
    const fake = withExpenses();
    vi.mocked(fake.api.expenses.get).mockResolvedValue({
      ok: false,
      error: { code: "SPF-2008" },
    });
    const user = userEvent.setup();
    renderApp("/expenses", fake);
    await user.click(await screen.findByRole("button", { name: OPEN_LUZ }));
    const sheet = await screen.findByRole("dialog", { name: "Edit expense" });
    expect(
      await within(sheet).findByText(/This item no longer exists/u)
    ).toBeVisible();
  });

  it("shows a viewer empty fields as a dash", async () => {
    const fake = withExpenses([LUZ], { role: "VIEWER" });
    vi.mocked(fake.api.expenses.get).mockResolvedValue({
      ok: true,
      data: {
        ...LUZ_DETAIL,
        receiptNumber: null,
        notes: null,
        attachments: [],
      },
    });
    const user = userEvent.setup();
    renderApp("/expenses", fake);
    await user.click(await screen.findByRole("button", { name: OPEN_LUZ }));
    const sheet = await screen.findByRole("dialog", { name: "Expense" });
    expect(await within(sheet).findAllByText("—")).toHaveLength(2);
    expect(within(sheet).getByText("No attachments.")).toBeVisible();
  });
});
