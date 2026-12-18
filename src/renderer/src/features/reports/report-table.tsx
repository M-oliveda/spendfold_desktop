import { useTranslation } from "react-i18next";

import { WRAP_CELL_CLASS } from "@/components/data/data-table.tsx";
import { MoneyValue } from "@/components/data/money-value.tsx";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import { useNumberFormat } from "@/hooks/use-number-format.ts";
import { useRegional } from "@/hooks/use-regional.ts";
import { formatMonth } from "@shared/dates.ts";
import {
  BASIS_POINTS,
  formatBasisPoints,
  formatShare,
} from "@shared/ratios.ts";

import type { Report } from "@shared/schemas/report.ts";

/** Props of {@link ReportTable}. */
export interface IReportTableProps {
  readonly report: Report;
  readonly currency: string;
}

/**
 * A report's groups (MASTERPLAN 4.6 `/reports`): name (and family when
 * grouped by class), count, total (shortened when large, with the exact
 * one kept) and share, with the totals in the last row. Groups come ordered from main: largest first, or months in
 * order.
 */
export function ReportTable({
  report,
  currency,
}: IReportTableProps): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const formatNumber = useNumberFormat();
  const byClass = report.groupBy === "class";
  const hidden = (percent: string): string =>
    t("app:share.hidden", { percent });
  const end = "text-end tabular-nums";
  // Row headers read like cells: the column header style is for the top row.
  const rowHead =
    "text-sm font-normal tracking-normal text-foreground normal-case";
  return (
    <Table>
      <TableCaption className="sr-only">
        {t(`app:reports.caption.${report.groupBy}`)}
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">
            {t(`app:reports.groupBy.${report.groupBy}`)}
          </TableHead>
          {byClass ? (
            <TableHead scope="col">{t("app:csv.columns.family")}</TableHead>
          ) : null}
          <TableHead
            scope="col"
            className="text-end"
          >
            {t("app:csv.columns.count")}
          </TableHead>
          <TableHead
            scope="col"
            className="text-end"
          >
            {t("app:csv.columns.amount")}
          </TableHead>
          <TableHead
            scope="col"
            className="text-end"
          >
            {t("app:csv.columns.share")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {report.rows.map((row) => (
          <TableRow key={row.key}>
            <TableHead
              scope="row"
              className={rowHead}
            >
              <div className={WRAP_CELL_CLASS}>
                {report.groupBy === "month"
                  ? formatMonth(row.label, locale, "long")
                  : row.label}
              </div>
            </TableHead>
            {byClass ? (
              <TableCell>
                <div className={WRAP_CELL_CLASS}>{row.familyName}</div>
              </TableCell>
            ) : null}
            <TableCell className={end}>{formatNumber(row.count)}</TableCell>
            <TableCell className={end}>
              <MoneyValue
                minor={row.totalMinor}
                currency={currency}
              />
            </TableCell>
            <TableCell className={end}>
              {formatShare(row.shareBasisPoints, row.totalMinor, locale, hidden)}
            </TableCell>
          </TableRow>
        ))}
        <TableRow className="font-medium">
          <TableHead
            scope="row"
            className={`${rowHead} font-medium`}
          >
            {t("app:reports.total")}
          </TableHead>
          {byClass ? <TableCell /> : null}
          <TableCell className={end}>
            {formatNumber(report.summary.count)}
          </TableCell>
          <TableCell className={end}>
            <MoneyValue
              minor={report.summary.totalMinor}
              currency={currency}
            />
          </TableCell>
          <TableCell className={end}>
            {formatBasisPoints(BASIS_POINTS, locale)}
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}
