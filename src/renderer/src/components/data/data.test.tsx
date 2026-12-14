import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { stubSpendfold } from "@/test/fake-api.ts";
import { renderWithProviders } from "@/test/render-app.tsx";

import { TablePagination } from "./table-pagination.tsx";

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
