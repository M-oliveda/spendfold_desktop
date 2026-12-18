import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { ExportCsvButton } from "@/components/data/export-csv-button.tsx";
import {
  ListEmpty,
  ListError,
  ListLoading,
} from "@/components/data/list-states.tsx";
import { PeriodField } from "@/components/data/period-field.tsx";
import { TotalsChart } from "@/components/data/totals-chart.tsx";
import { ChoiceSelect } from "@/components/form/choice-select.tsx";
import { PrintActions } from "@/components/print/print-actions.tsx";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import {
  ALL_FAMILIES,
  FamilySelect,
} from "@/features/classes/family-select.tsx";
import { useFamilyOptions } from "@/features/families/hooks.ts";
import { useListParams } from "@/hooks/use-list-params.ts";
import { useRegional } from "@/hooks/use-regional.ts";
import { useSettings } from "@/hooks/use-settings.ts";
import { resolvePeriod } from "@/lib/period.ts";
import { formatMonth, toLocalIsoDate } from "@shared/dates.ts";
import { formatMoney } from "@shared/money.ts";
import {
  MAX_REPORT_MONTHS,
  monthsSpanned,
  REPORT_GROUPS,
} from "@shared/schemas/report.ts";

import { useExportReport, usePrintReport, useReport } from "./hooks.ts";
import { ReportTable } from "./report-table.tsx";
import { REPORT_NUMERIC_PARAMS, reportUrlSchema, toReportQuery } from "./zod.ts";

import type { Report } from "@shared/schemas/report.ts";

/** How many families or classes the chart shows; the table has them all. */
export const CHART_TOP_COUNT = 10;

/** The chart of a report: every month, or the largest groups. */
function ReportChart({
  report,
  currency,
  locale,
}: {
  readonly report: Report;
  readonly currency: string;
  readonly locale: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const months = report.groupBy === "month";
  const rows = months ? report.rows : report.rows.slice(0, CHART_TOP_COUNT);
  return (
    <TotalsChart
      layout={months ? "columns" : "bars"}
      label={t(`app:reports.chart.${report.groupBy}`)}
      currency={currency}
      locale={locale}
      data={rows.map((row) => ({
        key: row.key,
        label: months ? formatMonth(row.label, locale) : row.label,
        totalMinor: row.totalMinor,
        formatted: formatMoney(row.totalMinor, currency, locale),
      }))}
    />
  );
}

/**
 * Reports (F2, MASTERPLAN 4.6 `/reports`): the expenses of a period
 * grouped by family, class or month, as a chart and a table, with CSV,
 * print and PDF for every role. The period, grouping and family live in
 * the address.
 */
export function ReportsPage(): React.JSX.Element {
  const { t } = useTranslation();
  const { locale } = useRegional();
  const { query, update } = useListParams(
    reportUrlSchema,
    REPORT_NUMERIC_PARAMS
  );
  const today = toLocalIsoDate(new Date());
  const reportQuery = useMemo(
    () => toReportQuery(query, today),
    [query, today]
  );
  // A report by month covers at most 120 months (owner decision, Phase 8).
  const tooManyMonths =
    reportQuery.groupBy === "month" &&
    monthsSpanned(reportQuery.from, reportQuery.to) > MAX_REPORT_MONTHS;
  const report = useReport(tooManyMonths ? undefined : reportQuery);
  const settings = useSettings();
  const families = useFamilyOptions();
  const exporter = useExportReport();
  const printer = usePrintReport(reportQuery);
  const currency = settings.data?.currency;
  const empty =
    tooManyMonths ||
    report.data === undefined ||
    report.data.summary.count === 0;

  function content(): React.JSX.Element {
    if (tooManyMonths) {
      return (
        <Alert>
          <AlertDescription>
            {t("app:validation.reportTooManyMonths", {
              count: MAX_REPORT_MONTHS,
            })}
          </AlertDescription>
        </Alert>
      );
    }
    const error = report.error ?? settings.error;
    if (error !== null) {
      return (
        <ListError
          error={error}
          onRetry={() => {
            void report.refetch();
            void settings.refetch();
          }}
        />
      );
    }
    if (report.data === undefined || currency === undefined) {
      return <ListLoading label={t("app:reports.loading")} />;
    }
    if (report.data.summary.count === 0) {
      return (
        <ListEmpty
          title={t("app:reports.empty.title")}
          description={t("app:reports.empty.description")}
        />
      );
    }
    return (
      <div className="flex flex-col gap-6">
        <ReportChart
          report={report.data}
          currency={currency}
          locale={locale}
        />
        <ReportTable
          report={report.data}
          currency={currency}
        />
      </div>
    );
  }

  // A size container: the filters follow the room beside the sidebar.
  return (
    <div className="@container flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-xl font-semibold">
          {t("common:nav.reports")}
        </h1>
        <div className="flex flex-wrap gap-2">
          <PrintActions
            printer={printer}
            defaultOrientation="portrait"
            disabled={empty}
          />
          <ExportCsvButton
            exporter={exporter}
            input={reportQuery}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 items-end gap-3 @md:grid-cols-2 @xl:grid-cols-3 @4xl:grid-cols-4">
        <PeriodField
          query={query}
          range={resolvePeriod(query, today)}
          onChange={update}
        />
        <div className="w-full">
          <ChoiceSelect
            label={t("app:reports.groupBy.label")}
            items={REPORT_GROUPS.map((group) => ({
              value: group,
              label: t(`app:reports.groupBy.${group}`),
            }))}
            value={query.groupBy}
            onChange={(groupBy) => {
              update({ groupBy });
            }}
          />
        </div>
        <div className="w-full">
          <FamilySelect
            label={t("app:expenses.fields.family")}
            families={families.data ?? []}
            value={query.familyId ?? ALL_FAMILIES}
            allowAll
            onChange={(familyId) => {
              update({
                familyId: familyId === ALL_FAMILIES ? undefined : familyId,
              });
            }}
          />
        </div>
      </div>
      {content()}
    </div>
  );
}
