import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  onSelectValue,
} from "@/components/ui/select.tsx";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { PAGE_SIZES } from "@shared/schemas/paging.ts";

import type { PageSize } from "@shared/schemas/paging.ts";

/** Props of {@link TablePagination}. */
export interface ITablePaginationProps {
  /** 1-based. */
  readonly page: number;
  readonly pageSize: PageSize;
  /** Rows on every page. */
  readonly total: number;
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange: (pageSize: PageSize) => void;
}

/**
 * The footer of a paged list: which rows show, rows per page, and the
 * previous and next pages. Numbers are formatted with the OS regional
 * locale (MASTERPLAN 4.7).
 */
export function TablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: ITablePaginationProps): React.JSX.Element {
  const { t } = useTranslation();
  const id = useId();
  const format = useNumberFormat();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  // Lists show an empty state instead of this footer when nothing matches.
  const first = Math.min(total, (page - 1) * pageSize + 1);
  const last = Math.min(total, page * pageSize);
  const items = PAGE_SIZES.map((size) => ({
    value: size,
    label: format(size),
  }));
  return (
    <nav
      aria-label={t("app:table.pagination")}
      className="flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <p
        role="status"
        className="text-muted-foreground"
      >
        {t("app:table.showing", {
          first: format(first),
          last: format(last),
          total: format(total),
        })}
      </p>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span
            id={`${id}-label`}
            className="text-muted-foreground"
          >
            {t("app:table.rowsPerPage")}
          </span>
          <Select
            items={items}
            value={pageSize}
            onValueChange={onSelectValue(onPageSizeChange)}
          >
            <SelectTrigger
              aria-labelledby={`${id}-label`}
              className="w-20"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <span className="text-muted-foreground">
          {t("app:table.pageOf", {
            page: format(page),
            pages: format(pages),
          })}
        </span>
        <Button
          variant="outline"
          size="icon"
          aria-label={t("app:table.previous")}
          disabled={page <= 1}
          onClick={() => {
            onPageChange(page - 1);
          }}
        >
          <ChevronLeftIcon aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label={t("app:table.next")}
          disabled={page >= pages}
          onClick={() => {
            onPageChange(page + 1);
          }}
        >
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
