import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
} from "@tanstack/react-query";

import { EXPENSES_QUERY_KEY } from "@/features/families/hooks.ts";
import { unwrap } from "@/lib/ipc.ts";

import type { IPrintRequest } from "@/components/print/print-actions.tsx";
import type { ExportResult } from "@shared/schemas/paging.ts";
import type { PrintResult } from "@shared/schemas/print.ts";
import type { Report, ReportQuery } from "@shared/schemas/report.ts";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

/**
 * A report (`reports:get`), or nothing while `query` is `undefined` (a
 * period the report cannot cover). Its key sits under the expenses key, so
 * any change to expenses, classes or families refreshes it.
 */
export function useReport(
  query: ReportQuery | undefined
): UseQueryResult<Report> {
  return useQuery({
    queryKey: [...EXPENSES_QUERY_KEY, "report", query],
    queryFn:
      query === undefined
        ? skipToken
        : () => unwrap(window.spendfold.reports.get(query)),
    placeholderData: keepPreviousData,
  });
}

/** `reports:exportCsv`: main asks where to save. */
export function useExportReport(): UseMutationResult<
  ExportResult,
  Error,
  ReportQuery
> {
  return useMutation({
    mutationFn: (input: ReportQuery) =>
      unwrap(window.spendfold.reports.exportCsv(input)),
  });
}

/** `print:report`: prints, or saves as PDF, the report as shown. */
export function usePrintReport(
  query: ReportQuery
): UseMutationResult<PrintResult, Error, IPrintRequest> {
  return useMutation({
    mutationFn: (request: IPrintRequest) =>
      unwrap(window.spendfold.print.report({ ...query, ...request })),
  });
}
