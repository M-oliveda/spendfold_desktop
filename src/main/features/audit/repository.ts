import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";

import { auditEvents, users } from "../../db/schema.ts";

import type { AuditAction, AuditEntity } from "../../../shared/audit.ts";
import type { AuditRow } from "../../../shared/schemas/audit.ts";
import type { SortDirection } from "../../../shared/schemas/paging.ts";
import type { DbExecutor } from "../../db/client.ts";
import type { SQL } from "drizzle-orm";

/** One audit event. */
export interface IAuditEvent {
  /** Who did it; `null` for the app itself. */
  readonly userId: number | null;
  readonly action: AuditAction;
  readonly entity: AuditEntity;
  readonly entityId: number | null;
  /** ISO 8601 UTC. */
  readonly at: string;
}

/**
 * Records an event. Call it inside the transaction of the change it
 * describes, so the log and the data never disagree.
 */
export function recordAudit(db: DbExecutor, event: IAuditEvent): void {
  db.insert(auditEvents).values(event).run();
}

/** What the audit log filters by (F5). */
export interface IAuditFilter {
  /** Events at or after this instant (ISO 8601 UTC). */
  readonly fromAt: string;
  /** Events before this instant (ISO 8601 UTC). */
  readonly beforeAt: string;
  readonly userId?: number | undefined;
  readonly action?: AuditAction | undefined;
  readonly entity?: AuditEntity | undefined;
  readonly direction: SortDirection;
}

/** A page window; without one, every row. */
export interface IAuditWindow {
  readonly limit: number;
  readonly offset: number;
}

/** The columns every read selects, with the account's display name. */
const ROW = {
  id: auditEvents.id,
  at: auditEvents.at,
  action: auditEvents.action,
  entity: sql<AuditEntity>`${auditEvents.entity}`,
  entityId: auditEvents.entityId,
  userId: auditEvents.userId,
  userName: users.displayName,
};

function where(filter: IAuditFilter): SQL | undefined {
  return and(
    gte(auditEvents.at, filter.fromAt),
    lt(auditEvents.at, filter.beforeAt),
    filter.userId === undefined
      ? undefined
      : eq(auditEvents.userId, filter.userId),
    filter.action === undefined
      ? undefined
      : eq(auditEvents.action, filter.action),
    filter.entity === undefined
      ? undefined
      : eq(auditEvents.entity, filter.entity)
  );
}

/**
 * The events matching `filter` by time (ties by id, so events written in
 * the same millisecond keep their order), and how many match in all. The
 * `at` index serves the period; timestamps are ISO strings, which sort in
 * time order.
 */
export function listAuditEvents(
  db: DbExecutor,
  filter: IAuditFilter,
  window?: IAuditWindow
): { rows: AuditRow[]; total: number } {
  const order = filter.direction === "asc" ? asc : desc;
  const condition = where(filter);
  const query = db
    .select(ROW)
    .from(auditEvents)
    .leftJoin(users, eq(auditEvents.userId, users.id))
    .where(condition)
    .orderBy(order(auditEvents.at), order(auditEvents.id));
  const rows =
    window === undefined
      ? query.all()
      : query.limit(window.limit).offset(window.offset).all();
  // count(*) without GROUP BY always returns exactly one row.
  const total = db
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(auditEvents)
    .where(condition)
    .all()
    .reduce((sum, row) => sum + row.total, 0);
  return { rows, total };
}
