import { EyeIcon, EyeOffIcon, PaperclipIcon } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { MoneyValue } from "@/components/data/money-value.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { useRegional } from "@/hooks/use-regional.ts";
import { usePrintSelectionStore } from "@/stores/print-selection.ts";
import { formatIsoDate } from "@shared/dates.ts";
import { formatMoney } from "@shared/money.ts";

import type { IDataColumn } from "@/components/data/data-table.tsx";
import type { ExpenseRow, ExpenseSort } from "@shared/schemas/expense.ts";

/** "Hide from print" for one row (D30): a toggle button. */
function PrintToggle({
  row,
  label,
}: {
  readonly row: ExpenseRow;
  readonly label: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const hidden = usePrintSelectionStore((state) => state.hidden.has(row.id));
  const toggle = usePrintSelectionStore((state) => state.toggle);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={hidden}
      aria-label={t("app:expenses.hideFromPrint", { expense: label })}
      onClick={() => {
        toggle(row.id);
      }}
    >
      {hidden ? (
        <EyeOffIcon aria-hidden="true" />
      ) : (
        <EyeIcon aria-hidden="true" />
      )}
    </Button>
  );
}

/**
 * The Expenses table's columns (MASTERPLAN 4.6). The date opens the side
 * sheet; the print column hides a row from the next printout. Notes are
 * shown in the sheet and the CSV, not the table, so it fits the minimum
 * window width (1024 px).
 */
export function useExpenseColumns(
  currency: string,
  open: (row: ExpenseRow) => void
): IDataColumn<ExpenseRow, ExpenseSort>[] {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const formatNumber = useNumberFormat();
  return useMemo((): IDataColumn<ExpenseRow, ExpenseSort>[] => {
    const describe = (row: ExpenseRow): string =>
      t("app:expenses.describe", {
        date: formatIsoDate(row.spentOn, locale),
        className: row.className,
        amount: formatMoney(row.amountMinor, currency, locale),
      });
    return [
      {
        id: "spentOn",
        header: t("app:expenses.fields.date"),
        sortKey: "spentOn",
        cell: (row) => (
          <Button
            variant="link"
            className="h-auto p-0"
            aria-label={t("app:expenses.open", { expense: describe(row) })}
            onClick={() => {
              open(row);
            }}
          >
            {formatIsoDate(row.spentOn, locale)}
          </Button>
        ),
      },
      {
        id: "family",
        header: t("app:expenses.fields.family"),
        sortKey: "family",
        wrap: true,
        cell: (row) => row.familyName,
      },
      {
        id: "class",
        header: t("app:expenses.fields.class"),
        sortKey: "class",
        wrap: true,
        cell: (row) => row.className,
      },
      {
        id: "receiptNumber",
        header: t("app:expenses.fields.receiptNumber"),
        sortKey: "receiptNumber",
        cell: (row) => row.receiptNumber,
      },
      {
        id: "attachments",
        header: t("app:expenses.fields.attachments"),
        // The cells show a paperclip and a count; the name is for screen
        // readers, so the table fits the minimum window width.
        hideHeader: true,
        numeric: true,
        cell: (row) =>
          row.attachmentCount === 0 ? null : (
            <span className="inline-flex items-center gap-1">
              <PaperclipIcon
                aria-hidden="true"
                className="size-3.5 text-muted-foreground"
              />
              {formatNumber(row.attachmentCount)}
            </span>
          ),
      },
      {
        id: "amount",
        header: t("app:expenses.fields.amount"),
        sortKey: "amount",
        numeric: true,
        cell: (row) => (
          <MoneyValue
            minor={row.amountMinor}
            currency={currency}
          />
        ),
      },
      {
        id: "print",
        header: t("app:expenses.printColumn"),
        hideHeader: true,
        numeric: true,
        cell: (row) => (
          <PrintToggle
            row={row}
            label={describe(row)}
          />
        ),
      },
    ];
  }, [t, locale, currency, formatNumber, open]);
}
