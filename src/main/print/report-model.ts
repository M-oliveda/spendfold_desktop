import {
  formatDateTime,
  formatIsoDate,
  formatMonth,
} from "../../shared/dates.ts";
import { averageMinor, formatMoney } from "../../shared/money.ts";
import { paperSizeFor } from "../../shared/paper.ts";
import { formatShare } from "../../shared/ratios.ts";
import { MAX_PRINT_ROWS } from "../../shared/schemas/print.ts";
import { findClassById } from "../features/classes/repository.ts";
import {
  listExpenses,
  summarizeExpenses,
} from "../features/expenses/repository.ts";
import { findFamilyById } from "../features/families/repository.ts";
import {
  readCurrency,
  readReportTitle,
} from "../features/settings/repository.ts";
import { AppError } from "../lib/app-error.ts";

import type { Language } from "../../shared/i18n/config.ts";
import type { ExpenseSummary } from "../../shared/schemas/expense.ts";
import type {
  printExpensesSchema,
  PrintModel,
  printReportSchema,
} from "../../shared/schemas/print.ts";
import type { ReportGroup } from "../../shared/schemas/report.ts";
import type { z } from "../../shared/zod.ts";
import type { IReportsService } from "../features/reports/service.ts";
import type { IClock } from "../lib/clock.ts";
import type { ISessionStore } from "../session/session-store.ts";

// The content of printouts and PDFs (MASTERPLAN 4.8): main reads the rows
// and totals from the database itself, from the page's filters only, and
// formats every text in the app's language and the OS regional format
// (D13), so the print page only lays it out (owner decision, Phase 8).

/** Translates a key with optional values (`app:print.hidden`, `{ count }`). */
export type PrintTranslate = (
  key: string,
  values?: Readonly<Record<string, string | number>>
) => string;

/** What {@link createPrintModels} needs. */
export interface IPrintModelsDeps {
  readonly session: ISessionStore;
  readonly reports: IReportsService;
  readonly clock: IClock;
  readonly translate: PrintTranslate;
  readonly language: () => Language;
  /** The OS regional format, already cleaned (`toRegionalLocale`). */
  readonly regionalLocale: () => string;
}

/** A printout's model and the file name a PDF of it gets. */
export interface IPrintout {
  readonly model: PrintModel;
  readonly pdfName: string;
}

/** Builds printouts. Electron-free. */
export interface IPrintModels {
  /**
   * The Expenses list without its hidden rows (D30).
   *
   * @throws AppError `REPORT_TOO_LARGE` above {@link MAX_PRINT_ROWS} rows.
   */
  expenses: (input: z.output<typeof printExpensesSchema>) => IPrintout;
  /** A report's groups and totals. */
  report: (input: z.output<typeof printReportSchema>) => IPrintout;
}

const REPORT_GROUP_COLUMNS: Readonly<Record<ReportGroup, readonly string[]>> = {
  family: ["app:csv.columns.family"],
  class: ["app:csv.columns.class", "app:csv.columns.family"],
  month: ["app:csv.columns.month"],
};

/** Creates the printout builder. */
export function createPrintModels(deps: IPrintModelsDeps): IPrintModels {
  const t = deps.translate;

  /** What every printout shares, formatted for the current settings. */
  function base(
    from: string,
    to: string,
    orientation: PrintModel["orientation"]
  ): {
    readonly locale: string;
    readonly currency: string;
    readonly money: (minor: number | bigint | string | null) => string;
    readonly number: (value: number) => string;
    readonly shared: Pick<
      PrintModel,
      "language" | "paper" | "orientation" | "title" | "empty"
    >;
    readonly lines: (filters: readonly string[]) => string[];
  } {
    const db = deps.session.db();
    const locale = deps.regionalLocale();
    const currency = readCurrency(db);
    const numbers = new Intl.NumberFormat(locale);
    return {
      locale,
      currency,
      money: (minor) =>
        minor === null ? "—" : formatMoney(minor, currency, locale),
      number: (value) => numbers.format(value),
      shared: {
        language: deps.language(),
        paper: paperSizeFor(locale),
        orientation,
        title: readReportTitle(db),
        empty: t("app:print.empty"),
      },
      lines: (filters) => [
        t("app:print.period", {
          from: formatIsoDate(from, locale),
          to: formatIsoDate(to, locale),
        }),
        ...filters,
        t("app:print.generated", {
          date: formatDateTime(deps.clock.now().toISOString(), locale),
        }),
      ],
    };
  }

  function summaryItems(
    summary: ExpenseSummary,
    money: (minor: number | bigint | string | null) => string,
    number: (value: number) => string
  ): PrintModel["summary"] {
    return [
      { label: t("app:expenses.summary.count"), value: number(summary.count) },
      {
        label: t("app:expenses.summary.total"),
        value: money(summary.totalMinor),
      },
      {
        label: t("app:expenses.summary.average"),
        value: money(
          summary.count === 0
            ? null
            : averageMinor(summary.totalMinor, summary.count)
        ),
      },
      { label: t("app:expenses.summary.min"), value: money(summary.minMinor) },
      { label: t("app:expenses.summary.max"), value: money(summary.maxMinor) },
    ];
  }

  function familyLine(familyId: number | undefined): string[] {
    const family =
      familyId === undefined
        ? undefined
        : findFamilyById(deps.session.db(), familyId);
    return family === undefined
      ? []
      : [t("app:print.filters.family", { name: family.name })];
  }

  return {
    expenses: (input) => {
      const db = deps.session.db();
      const shown = summarizeExpenses(db, {
        ...input,
        excludeIds: input.hiddenIds,
      });
      if (shown.count > MAX_PRINT_ROWS) {
        throw new AppError("REPORT_TOO_LARGE");
      }
      const hidden = summarizeExpenses(db, input).count - shown.count;
      const { locale, money, number, shared, lines } = base(
        input.from,
        input.to,
        input.orientation
      );
      const classRow =
        input.classId === undefined
          ? undefined
          : findClassById(db, input.classId);
      const filters = [
        ...familyLine(input.familyId),
        ...(classRow === undefined
          ? []
          : [t("app:print.filters.class", { name: classRow.name })]),
        ...(input.amountMin === undefined
          ? []
          : [
              t("app:print.filters.amountMin", {
                amount: money(input.amountMin),
              }),
            ]),
        ...(input.amountMax === undefined
          ? []
          : [
              t("app:print.filters.amountMax", {
                amount: money(input.amountMax),
              }),
            ]),
        ...(input.attachments === "any"
          ? []
          : [t(`app:print.filters.attachments.${input.attachments}`)]),
        ...(input.search === undefined
          ? []
          : [t("app:print.filters.search", { text: input.search })]),
      ];
      const rows = listExpenses(db, { ...input, excludeIds: input.hiddenIds });
      return {
        pdfName: `Spendfold-expenses-${input.from}-${input.to}.pdf`,
        model: {
          ...shared,
          heading: t("app:print.heading.expenses"),
          details: lines(filters),
          caption: t("app:expenses.caption"),
          columns: [
            { label: t("app:csv.columns.date"), align: "start", wrap: "none" },
            {
              label: t("app:csv.columns.family"),
              align: "start",
              wrap: "words",
            },
            {
              label: t("app:csv.columns.class"),
              align: "start",
              wrap: "words",
            },
            {
              label: t("app:csv.columns.receiptNumber"),
              align: "start",
              wrap: "words",
            },
            {
              label: t("app:csv.columns.notes"),
              align: "start",
              wrap: "anywhere",
            },
            { label: t("app:csv.columns.amount"), align: "end", wrap: "none" },
          ],
          rows: rows.map((row) => [
            formatIsoDate(row.spentOn, locale, "short"),
            row.familyName,
            row.className,
            row.receiptNumber ?? "",
            row.notes ?? "",
            money(row.amountMinor),
          ]),
          summary: summaryItems(shown, money, number),
          note:
            hidden === 0
              ? null
              : t("app:print.hidden", {
                  count: hidden,
                  formatted: number(hidden),
                }),
        },
      };
    },

    report: (input) => {
      const report = deps.reports.get(input);
      if (report.rows.length > MAX_PRINT_ROWS) {
        throw new AppError("REPORT_TOO_LARGE");
      }
      const { locale, money, number, shared, lines } = base(
        input.from,
        input.to,
        input.orientation
      );
      const share = (basisPoints: number, part: string): string =>
        formatShare(basisPoints, part, locale, (shown) =>
          t("app:share.hidden", { percent: shown })
        );
      return {
        pdfName: `Spendfold-report-${input.groupBy}-${input.from}-${input.to}.pdf`,
        model: {
          ...shared,
          heading: t(`app:print.heading.${input.groupBy}`),
          details: lines(familyLine(input.familyId)),
          caption: t(`app:print.heading.${input.groupBy}`),
          columns: [
            ...REPORT_GROUP_COLUMNS[input.groupBy].map((key) => ({
              label: t(key),
              align: "start" as const,
              wrap: "words" as const,
            })),
            { label: t("app:csv.columns.count"), align: "end", wrap: "none" },
            { label: t("app:csv.columns.amount"), align: "end", wrap: "none" },
            { label: t("app:csv.columns.share"), align: "end", wrap: "none" },
          ],
          rows: report.rows.map((row) => [
            input.groupBy === "month"
              ? formatMonth(row.label, locale, "long")
              : row.label,
            // Only a row grouped by class has a family.
            ...(row.familyName === null ? [] : [row.familyName]),
            number(row.count),
            money(row.totalMinor),
            share(row.shareBasisPoints, row.totalMinor),
          ]),
          summary: summaryItems(report.summary, money, number),
          note: null,
        },
      };
    },
  };
}
