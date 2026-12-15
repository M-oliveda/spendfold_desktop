import { EyeIcon, PlusIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { DataTable } from "@/components/data/data-table.tsx";
import { ExportCsvButton } from "@/components/data/export-csv-button.tsx";
import {
  ListEmpty,
  ListError,
  ListLoading,
} from "@/components/data/list-states.tsx";
import { TablePagination } from "@/components/data/table-pagination.tsx";
import { PrintActions } from "@/components/print/print-actions.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useSessionUser } from "@/features/auth/hooks.ts";
import { useFamilyOptions } from "@/features/families/hooks.ts";
import { useListParams } from "@/hooks/use-list-params.ts";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { useSettings } from "@/hooks/use-settings.ts";
import { usePrintSelectionStore } from "@/stores/print-selection.ts";
import { useUiStore } from "@/stores/ui.ts";
import { toLocalIsoDate } from "@shared/dates.ts";
import { hasRole } from "@shared/roles.ts";

import { useExpenseColumns } from "./expense-columns.tsx";
import { ExpenseFilters } from "./expense-filters.tsx";
import { ExpenseSheet } from "./expense-sheet.tsx";
import {
  useClassOptions,
  useExpenses,
  useExportExpenses,
  usePrintExpenses,
} from "./hooks.ts";
import { SummaryBar } from "./summary-bar.tsx";
import {
  EXPENSE_NUMERIC_PARAMS,
  expenseUrlSchema,
  toExportInput,
  toListQuery,
} from "./zod.ts";

import type { SheetMode } from "./expense-sheet.tsx";
import type { ExpenseRow } from "@shared/schemas/expense.ts";

/** "N expenses hidden from print · Show all" (D30). */
function HiddenFromPrint(): React.JSX.Element | null {
  const { t } = useTranslation();
  const formatNumber = useNumberFormat();
  const count = usePrintSelectionStore((state) => state.hidden.size);
  const clear = usePrintSelectionStore((state) => state.clear);
  if (count === 0) {
    return null;
  }
  return (
    <p
      role="status"
      className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
    >
      {t("app:expenses.hiddenCount", {
        count,
        formatted: formatNumber(count),
      })}
      <Button
        variant="link"
        className="h-auto p-0"
        onClick={clear}
      >
        <EyeIcon aria-hidden="true" />
        {t("app:expenses.showAllInPrint")}
      </Button>
    </p>
  );
}

/**
 * Expenses (MASTERPLAN 4.6 `/expenses`): a period (the current month by
 * default, D29) with filters, sorting, paging and totals in SQL, CSV for
 * every role, "hide from print" per row, and the side sheet to add, edit
 * or (for viewers) read an expense with its attachments.
 */
export function ExpensesPage(): React.JSX.Element {
  const { t } = useTranslation();
  const user = useSessionUser();
  const canEdit = user !== undefined && hasRole(user.role, "EDITOR");
  const { query, update } = useListParams(
    expenseUrlSchema,
    EXPENSE_NUMERIC_PARAMS
  );
  const today = toLocalIsoDate(new Date());
  const listQuery = useMemo(() => toListQuery(query, today), [query, today]);
  const expenses = useExpenses(listQuery);
  const settings = useSettings();
  const classes = useClassOptions();
  const families = useFamilyOptions();
  const exporter = useExportExpenses();
  const exportInput = toExportInput(query, today);
  const hiddenIds = usePrintSelectionStore((state) => state.hidden);
  const printer = usePrintExpenses(exportInput, hiddenIds);
  const [sheet, setSheet] = useState<SheetMode | undefined>();
  const newRequested = useUiStore((state) => state.newExpenseRequested);
  const clearNewRequest = useUiStore((state) => state.clearNewExpenseRequest);
  const noClasses = classes.isSuccess && classes.data.length === 0;
  const currency = settings.data?.currency;

  // "New expense" from the native menu or the palette opens the sheet,
  // which clears the request when it closes.
  const shown: SheetMode | undefined =
    sheet ??
    (newRequested && canEdit && !noClasses ? { kind: "create" } : undefined);

  const open = useCallback(
    (row: ExpenseRow) => {
      setSheet({ kind: canEdit ? "edit" : "view", id: row.id });
    },
    [canEdit]
  );
  const columns = useExpenseColumns(currency ?? "USD", open);

  function emptyState(): React.JSX.Element {
    if (noClasses) {
      return (
        <ListEmpty
          title={t("app:expenses.noClasses.title")}
          description={t("app:expenses.noClasses.description")}
          action={
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to="/classes" />}
            >
              {t("common:nav.classes")}
            </Button>
          }
        />
      );
    }
    const filtered =
      query.familyId !== undefined ||
      query.classId !== undefined ||
      query.amountMin !== undefined ||
      query.amountMax !== undefined ||
      query.attachments !== "any" ||
      query.search !== undefined;
    return filtered ? (
      <ListEmpty
        title={t("app:table.noMatches.title")}
        description={t("app:table.noMatches.description")}
      />
    ) : (
      <ListEmpty
        title={t("app:expenses.empty.title")}
        description={t(
          canEdit
            ? "app:expenses.empty.description"
            : "app:expenses.empty.readOnly"
        )}
      />
    );
  }

  function list(): React.JSX.Element {
    const error = expenses.error ?? settings.error;
    if (error !== null) {
      return (
        <ListError
          error={error}
          onRetry={() => {
            void expenses.refetch();
            void settings.refetch();
          }}
        />
      );
    }
    if (expenses.data === undefined || currency === undefined) {
      return <ListLoading label={t("app:expenses.loading")} />;
    }
    const page = expenses.data;
    if (page.total === 0) {
      return emptyState();
    }
    return (
      <div className="flex flex-col gap-4">
        <SummaryBar
          summary={page.summary}
          currency={currency}
        />
        <HiddenFromPrint />
        <DataTable
          caption={t("app:expenses.caption")}
          columns={columns}
          rows={page.rows}
          getRowId={(row) => String(row.id)}
          sort={query.sort}
          direction={query.direction}
          onSortChange={(sort, direction) => {
            update({ sort, direction });
          }}
        />
        <TablePagination
          page={page.page}
          pageSize={page.pageSize}
          total={page.total}
          onPageChange={(next) => {
            update({ page: next });
          }}
          onPageSizeChange={(pageSize) => {
            update({ pageSize });
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-xl font-semibold">
          {t("common:nav.expenses")}
        </h1>
        <div className="flex flex-wrap gap-2">
          <PrintActions
            printer={printer}
            defaultOrientation="landscape"
            disabled={expenses.data === undefined || expenses.data.total === 0}
          />
          <ExportCsvButton
            exporter={exporter}
            input={exportInput}
          />
          {canEdit ? (
            <Button
              disabled={!classes.isSuccess || noClasses}
              onClick={() => {
                setSheet({ kind: "create" });
              }}
            >
              <PlusIcon aria-hidden="true" />
              {t("app:expenses.create.action")}
            </Button>
          ) : null}
        </div>
      </div>
      {currency === undefined ? null : (
        <ExpenseFilters
          query={query}
          update={update}
          families={families.data ?? []}
          classes={classes.data ?? []}
          currency={currency}
          today={today}
        />
      )}
      {list()}
      {shown === undefined || currency === undefined ? null : (
        <ExpenseSheet
          mode={shown}
          currency={currency}
          defaultClassId={query.classId}
          onClose={() => {
            setSheet(undefined);
            clearNewRequest();
          }}
        />
      )}
    </div>
  );
}
