import { fromIsoDate } from "../../../shared/dates.ts";
import { exportFileName } from "../catalog/write.ts";
import { listAuditEvents } from "./repository.ts";

import type {
  AuditExportQuery,
  AuditRow,
  auditListQuerySchema,
} from "../../../shared/schemas/audit.ts";
import type { IPage } from "../../../shared/schemas/paging.ts";
import type { z } from "../../../shared/zod.ts";
import type { IClock } from "../../lib/clock.ts";
import type { ISessionStore } from "../../session/session-store.ts";
import type { ICsvFile } from "../export/service.ts";
import type { IAuditFilter } from "./repository.ts";

/** What {@link createAuditService} needs. */
export interface IAuditServiceDeps {
  readonly session: ISessionStore;
  readonly clock: IClock;
}

/** The audit log screen (F5; admins, checked by the router). */
export interface IAuditService {
  /** `audit:list`. */
  list: (query: z.output<typeof auditListQuerySchema>) => IPage<AuditRow>;
  /** `audit:exportCsv`: every matching event, oldest or newest first. */
  csvFile: (query: AuditExportQuery) => ICsvFile;
}

/**
 * The UTC instants of a period of local days: from the first day's local
 * midnight up to (not including) the local midnight after the last day.
 * Events are stored in UTC; the screen speaks in the computer's days.
 */
export function localDaysToUtc(
  from: string,
  to: string
): Pick<IAuditFilter, "fromAt" | "beforeAt"> {
  const after = fromIsoDate(to);
  after.setDate(after.getDate() + 1);
  return {
    fromAt: fromIsoDate(from).toISOString(),
    beforeAt: after.toISOString(),
  };
}

function filterOf(query: AuditExportQuery): IAuditFilter {
  return {
    ...localDaysToUtc(query.from, query.to),
    userId: query.userId,
    action: query.action,
    entity: query.entity,
    direction: query.sortDirection,
  };
}

/** Creates the audit service. Electron-free. */
export function createAuditService(deps: IAuditServiceDeps): IAuditService {
  return {
    list: (query) => {
      const { rows, total } = listAuditEvents(
        deps.session.db(),
        filterOf(query),
        {
          limit: query.pageSize,
          offset: (query.page - 1) * query.pageSize,
        }
      );
      return { rows, total, page: query.page, pageSize: query.pageSize };
    },
    csvFile: (query) => ({
      defaultName: exportFileName("audit", deps.clock),
      header: [
        "app:csv.columns.time",
        "app:csv.columns.userId",
        "app:csv.columns.user",
        "app:csv.columns.action",
        "app:csv.columns.entity",
        "app:csv.columns.entityId",
      ],
      // Stable codes and UTC times: the file is for records, not reading.
      rows: listAuditEvents(deps.session.db(), filterOf(query)).rows.map(
        (row) => [
          row.at,
          row.userId,
          row.userName,
          row.action,
          row.entity,
          row.entityId,
        ]
      ),
    }),
  };
}
