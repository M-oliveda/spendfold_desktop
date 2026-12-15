import { PERIOD_CHOICES, resolvePeriod } from "@/lib/period.ts";
import { auditActionSchema, auditEntitySchema } from "@shared/audit.ts";
import { isoDateSchema } from "@shared/dates.ts";
import {
  pageNumberSchema,
  pageSizeSchema,
  rowIdSchema,
  sortDirectionSchema,
} from "@shared/schemas/paging.ts";
import { z } from "@shared/zod.ts";

import type { AuditListQuery } from "@shared/schemas/audit.ts";

// The audit log's address (deviation V8): the shared audit query, with the
// period as a preset or a custom range (owner decision, Phase 9: this month
// by default, newest first).

/** The audit log as it sits in the address (`#/audit?action=LOGIN&…`). */
export const auditUrlSchema = z
  .strictObject({
    period: z.enum(PERIOD_CHOICES).default("thisMonth"),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    userId: rowIdSchema.optional(),
    action: auditActionSchema.optional(),
    entity: auditEntitySchema.optional(),
    direction: sortDirectionSchema.default("desc"),
    page: pageNumberSchema,
    pageSize: pageSizeSchema,
  })
  .refine(
    (query) =>
      query.period !== "custom" ||
      (query.from !== undefined &&
        query.to !== undefined &&
        query.from <= query.to),
    { error: "rangeReversed" }
  );

/** The audit log as it sits in the address. */
export type AuditUrlQuery = z.output<typeof auditUrlSchema>;

/** The address keys whose values are numbers. */
export const AUDIT_NUMERIC_PARAMS = ["userId", "page", "pageSize"] as const;

/** The `audit:list` input of the page shown. */
export function toAuditQuery(
  query: AuditUrlQuery,
  today: string
): AuditListQuery {
  return {
    ...resolvePeriod(query, today),
    userId: query.userId,
    action: query.action,
    entity: query.entity,
    sortDirection: query.direction,
    page: query.page,
    pageSize: query.pageSize,
  };
}
