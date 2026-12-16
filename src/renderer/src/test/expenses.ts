import { vi } from "vitest";

import { stubSpendfold, TEST_SETTINGS, unlocked } from "./fake-api.ts";

import type { IFakeApi } from "./fake-api.ts";
import type { Role } from "@shared/roles.ts";
import type { ClassOption } from "@shared/schemas/class.ts";
import type {
  ExpenseDetail,
  ExpenseRow,
  ExpenseSummary,
} from "@shared/schemas/expense.ts";
import type { FamilyOption } from "@shared/schemas/family.ts";

// Test data of the Expenses screen tests. Never imported by the app.

export const FAMILIES: FamilyOption[] = [
  { id: 1, name: "Hogar" },
  { id: 2, name: "Ocio" },
];

export const CLASSES: ClassOption[] = [
  { id: 10, name: "Luz", familyId: 1, familyName: "Hogar" },
  { id: 11, name: "Agua", familyId: 1, familyName: "Hogar" },
  { id: 20, name: "Cine", familyId: 2, familyName: "Ocio" },
];

export const LUZ: ExpenseRow = {
  id: 100,
  spentOn: "2026-12-05",
  amountMinor: 123_456,
  classId: 10,
  className: "Luz",
  familyId: 1,
  familyName: "Hogar",
  receiptNumber: "F-1",
  notes: "Factura de diciembre",
  attachmentCount: 2,
  createdAt: "2026-12-05T10:00:00.000Z",
  updatedAt: "2026-12-05T10:00:00.000Z",
};

export const CINE: ExpenseRow = {
  ...LUZ,
  id: 101,
  spentOn: "2026-12-07",
  amountMinor: 900,
  classId: 20,
  className: "Cine",
  familyId: 2,
  familyName: "Ocio",
  receiptNumber: null,
  notes: null,
  attachmentCount: 0,
};

export const LUZ_DETAIL: ExpenseDetail = {
  ...LUZ,
  attachments: [
    {
      id: 7,
      fileName: "factura.png",
      mimeType: "image/png",
      sizeBytes: 2048,
      createdAt: "2026-12-05T10:00:00.000Z",
    },
    {
      id: 8,
      fileName: "factura.pdf",
      mimeType: "application/pdf",
      sizeBytes: 3 * 1024 * 1024,
      createdAt: "2026-12-05T10:00:00.000Z",
    },
  ],
};

/** The totals of `rows`. */
export function summaryOf(rows: readonly ExpenseRow[]): ExpenseSummary {
  const amounts = rows.map((row) => row.amountMinor);
  return {
    count: rows.length,
    totalMinor: String(amounts.reduce((sum, value) => sum + value, 0)),
    minMinor: amounts.length === 0 ? null : Math.min(...amounts),
    maxMinor: amounts.length === 0 ? null : Math.max(...amounts),
  };
}

/** A fake API answering the Expenses screen's channels. */
export function withExpenses(
  rows: readonly ExpenseRow[] = [LUZ, CINE],
  options: {
    readonly role?: Role;
    readonly total?: number;
    readonly classes?: readonly ClassOption[];
    readonly currency?: string;
  } = {}
): IFakeApi {
  const fake = stubSpendfold({
    session: unlocked({ role: options.role ?? "ADMIN" }),
  });
  vi.mocked(fake.api.expenses.list).mockImplementation((query) =>
    Promise.resolve({
      ok: true,
      data: {
        rows: [...rows],
        total: options.total ?? rows.length,
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 25,
        summary: summaryOf(rows),
      },
    })
  );
  vi.mocked(fake.api.expenses.get).mockResolvedValue({
    ok: true,
    data: LUZ_DETAIL,
  });
  vi.mocked(fake.api.classes.options).mockResolvedValue({
    ok: true,
    data: [...(options.classes ?? CLASSES)],
  });
  vi.mocked(fake.api.families.options).mockResolvedValue({
    ok: true,
    data: [...FAMILIES],
  });
  vi.mocked(fake.api.settings.get).mockResolvedValue({
    ok: true,
    data: { ...TEST_SETTINGS, currency: options.currency ?? "USD" },
  });
  return fake;
}

/** A small PNG-signed file, as a user would choose it. */
export function pngFile(name = "recibo.png", size = 32): File {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return new File([bytes], name, { type: "image/png" });
}

/** A small PDF-signed file. */
export function pdfFile(name = "recibo.pdf"): File {
  return new File(["%PDF-1.4\n%%EOF\n"], name, { type: "application/pdf" });
}
