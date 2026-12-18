import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { stubSpendfold } from "@/test/fake-api.ts";
import { renderWithProviders } from "@/test/render-app.tsx";

import { DataTable } from "./data-table.tsx";
import { MoneyValue, ShortenedText } from "./money-value.tsx";
import { TablePagination } from "./table-pagination.tsx";

describe("DataTable", () => {
  it("wraps free-text columns and keeps the others on one line", () => {
    const longName = "Family with a very long name ".repeat(3).trim();
    renderWithProviders(
      <DataTable
        caption="Families"
        columns={[
          { id: "name", header: "Name", wrap: true, cell: (row) => row.name },
          { id: "count", header: "Count", numeric: true, cell: () => "3" },
        ]}
        rows={[{ id: "1", name: longName }]}
        getRowId={(row) => row.id}
        sort="name"
        direction="asc"
        onSortChange={vi.fn()}
      />
    );
    // The cap sits on a block inside the cell: cells ignore `max-width`.
    expect(screen.getByText(longName)).toHaveClass(
      "whitespace-normal",
      "max-w-xs"
    );
    const count = screen.getByRole("cell", { name: "3" });
    expect(count).toHaveClass("whitespace-nowrap", "text-right");
    expect(count.firstElementChild).toBeNull();
  });
});

describe("TablePagination", () => {
  it("formats numbers in en-US until main reports the regional locale", () => {
    renderWithProviders(
      <TablePagination
        page={2}
        pageSize={25}
        total={1234}
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
      />,
      stubSpendfold(),
      { cacheAppInfo: false }
    );
    expect(screen.getByText("Showing 26–50 of 1,234")).toBeVisible();
    expect(screen.getByText("Page 2 of 50")).toBeVisible();
  });
});

describe("MoneyValue", () => {
  it("shows an amount under a million exactly, as plain text", () => {
    renderWithProviders(
      <MoneyValue
        minor={99_999_999}
        currency="USD"
      />
    );
    const value = screen.getByText("$999,999.99");
    expect(value).toBeVisible();
    expect(value).not.toHaveAttribute("tabindex");
  });

  it("shortens a larger amount and keeps the exact one", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <MoneyValue
        minor="1000000014171"
        currency="USD"
      />
    );
    expect(screen.getByText("$10B")).toHaveAttribute("aria-hidden", "true");
    // Screen readers read the exact amount instead.
    expect(screen.getByText("$10,000,000,141.71")).toHaveClass("sr-only");
    // Keyboard focus opens the tooltip with the exact amount.
    await user.tab();
    expect(await screen.findAllByText("$10,000,000,141.71")).toHaveLength(2);
  });
});

describe("ShortenedText", () => {
  it("adds its class to plain text", () => {
    renderWithProviders(
      <ShortenedText
        shown="12.5%"
        exact="12.5%"
        className="font-medium"
      />
    );
    expect(screen.getByText("12.5%")).toHaveClass("font-medium");
  });
});
