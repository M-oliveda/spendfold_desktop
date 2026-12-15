import { auditActionSchema, auditEntitySchema } from "../audit.ts";
import { isoDateSchema } from "../dates.ts";
import { z } from "../zod.ts";
import {
  pagedSchema,
  pageNumberSchema,
  pageSizeSchema,
  rowIdSchema,
  sortDirectionSchema,
} from "./paging.ts";

// The audit log screen (F5, MASTERPLAN 4.6 `/audit`; owner decision,
// Phase 9): admins filter by period, account, action and entity, newest
// first by default, and export the same rows as CSV.

/** The filters of the audit log and its CSV export. */
const auditFilterFields = {
  /** First local day of the period, included. */
  from: isoDateSchema,
  /** Last local day of the period, included. */
  to: isoDateSchema,
  userId: rowIdSchema.optional(),
  action: auditActionSchema.optional(),
  entity: auditEntitySchema.optional(),
  /** By time: newest first unless asked otherwise. */
  sortDirection: sortDirectionSchema.default("desc"),
};

/** `audit:exportCsv`: every event matching the filters. */
export const auditExportSchema = z
  .strictObject(auditFilterFields)
  .refine((query) => query.from <= query.to, { error: "rangeReversed" });

/** The audit filters. */
export type AuditExportQuery = z.output<typeof auditExportSchema>;

/** `audit:list`: one page of events matching the filters. */
export const auditListQuerySchema = z
  .strictObject({
    ...auditFilterFields,
    page: pageNumberSchema,
    pageSize: pageSizeSchema,
  })
  .refine((query) => query.from <= query.to, { error: "rangeReversed" });

/** An audit list query, as the renderer sends it. */
export type AuditListQuery = z.input<typeof auditListQuerySchema>;

/** One event of the audit log. */
export const auditRowSchema = z.strictObject({
  id: rowIdSchema,
  /** ISO 8601 UTC. */
  at: z.string(),
  action: auditActionSchema,
  entity: auditEntitySchema,
  entityId: z.int().nullable(),
  /** `null` for the app itself. */
  userId: z.int().nullable(),
  /** The account's display name; `null` for the app itself. */
  userName: z.string().nullable(),
});

/** One event of the audit log. */
export type AuditRow = z.infer<typeof auditRowSchema>;

/** One page of the audit log. */
export const auditPageSchema = pagedSchema(auditRowSchema);
