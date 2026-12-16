import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";

import { unwrap } from "@/lib/ipc.ts";

import type { AuditListQuery, AuditRow } from "@shared/schemas/audit.ts";
import type { ExportResult, IPage } from "@shared/schemas/paging.ts";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

/** The query key of the audit channels. */
export const AUDIT_QUERY_KEY = ["audit"] as const;

/** One page of the audit log; the last page stays while the next loads. */
export function useAuditEvents(
  query: AuditListQuery
): UseQueryResult<IPage<AuditRow>> {
  return useQuery({
    queryKey: [...AUDIT_QUERY_KEY, "list", query],
    queryFn: () => unwrap(window.spendfold.audit.list(query)),
    placeholderData: keepPreviousData,
  });
}

/** `audit:exportCsv`: the events matching the filters, without paging. */
export function useExportAudit(): UseMutationResult<
  ExportResult,
  Error,
  AuditListQuery
> {
  return useMutation({
    // The export takes the filters only: `audit:exportCsv` refuses paging.
    mutationFn: (query) =>
      unwrap(
        window.spendfold.audit.exportCsv({
          from: query.from,
          to: query.to,
          userId: query.userId,
          action: query.action,
          entity: query.entity,
          sortDirection: query.sortDirection,
        })
      ),
  });
}
