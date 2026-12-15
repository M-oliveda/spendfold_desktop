import { sql } from "drizzle-orm";
import {
  blob,
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import { MAX_ATTACHMENT_BYTES } from "../../shared/attachments.ts";
import { MAX_AMOUNT_MINOR } from "../../shared/money.ts";

// The data model of MASTERPLAN 4.3 (Phase 2 spike; owner decision: the full
// 1.0.0 schema in the first migration). Tables are snake_case and plural.
// Timestamps are ISO 8601 UTC strings written by the app's injected clock;
// dates are ISO `YYYY-MM-DD` (D13). IDs use AUTOINCREMENT, so a deleted ID
// is never reused (D10). Names are unique without regard to case (D11)
// through `COLLATE NOCASE` expression indexes.

/** Account roles (MASTERPLAN 4.5); mirrors `ROLES` in src/shared/roles.ts. */
const ROLE_CHECK = sql`'ADMIN', 'EDITOR', 'VIEWER'`;

/**
 * Attachment types (MASTERPLAN 2.4), checked by file signature on upload;
 * mirrors `ATTACHMENT_MIME_TYPES` in src/shared/attachments.ts. The limits
 * (`MAX_ATTACHMENT_BYTES`, `MAX_AMOUNT_MINOR`) live in src/shared/ too, so
 * the renderer, the services and these CHECKs use the same numbers.
 */
const MIME_CHECK = sql`'image/png', 'image/jpeg', 'image/webp', 'application/pdf'`;

const timestamps = {
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
};

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    username: text("username").notNull(),
    displayName: text("display_name").notNull(),
    role: text("role", { enum: ["ADMIN", "EDITOR", "VIEWER"] }).notNull(),
    mustChangePassword: integer("must_change_password", { mode: "boolean" })
      .notNull()
      .default(false),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    lastLoginAt: text("last_login_at"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("users_username_unique").on(
      sql`${table.username} COLLATE NOCASE`
    ),
    check("users_role_check", sql`${table.role} IN (${ROLE_CHECK})`),
  ]
);

export const settings = sqliteTable(
  "settings",
  {
    id: integer("id").primaryKey(),
    currency: text("currency").notNull(),
    reportTitle: text("report_title").notNull(),
    /** `null` turns auto-lock off. */
    autoLockMinutes: integer("auto_lock_minutes").default(15),
    updateCheckEnabled: integer("update_check_enabled", { mode: "boolean" })
      .notNull()
      .default(true),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    // A single row.
    check("settings_single_row", sql`${table.id} = 1`),
    check("settings_currency_code", sql`length(${table.currency}) = 3`),
    check(
      "settings_auto_lock_range",
      sql`${table.autoLockMinutes} IS NULL OR ${table.autoLockMinutes} BETWEEN 1 AND 120`
    ),
  ]
);

export const families = sqliteTable(
  "families",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    description: text("description"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("families_name_unique").on(sql`${table.name} COLLATE NOCASE`),
    check("families_name_length", sql`length(${table.name}) BETWEEN 1 AND 80`),
    check(
      "families_description_length",
      sql`${table.description} IS NULL OR length(${table.description}) <= 500`
    ),
  ]
);

export const classes = sqliteTable(
  "classes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    familyId: integer("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("classes_name_unique").on(sql`${table.name} COLLATE NOCASE`),
    index("classes_family_id_idx").on(table.familyId),
    // The same limits as families (owner decision, Phase 6; migration 0001).
    check("classes_name_length", sql`length(${table.name}) BETWEEN 1 AND 80`),
    check(
      "classes_description_length",
      sql`${table.description} IS NULL OR length(${table.description}) <= 500`
    ),
  ]
);

export const expenses = sqliteTable(
  "expenses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    classId: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    spentOn: text("spent_on").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    receiptNumber: text("receipt_number"),
    notes: text("notes"),
    createdBy: integer("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (table) => [
    index("expenses_spent_on_idx").on(table.spentOn),
    index("expenses_class_id_spent_on_idx").on(table.classId, table.spentOn),
    check(
      "expenses_amount_range",
      sql`${table.amountMinor} > 0 AND ${table.amountMinor} <= ${sql.raw(String(MAX_AMOUNT_MINOR))}`
    ),
    check(
      "expenses_spent_on_format",
      sql`${table.spentOn} GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'`
    ),
    check(
      "expenses_receipt_number_length",
      sql`${table.receiptNumber} IS NULL OR length(${table.receiptNumber}) <= 64`
    ),
    check(
      "expenses_notes_length",
      sql`${table.notes} IS NULL OR length(${table.notes}) <= 1000`
    ),
  ]
);

export const attachments = sqliteTable(
  "attachments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    expenseId: integer("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),
    content: blob("content", { mode: "buffer" }).notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("attachments_expense_id_idx").on(table.expenseId),
    check("attachments_mime_type", sql`${table.mimeType} IN (${MIME_CHECK})`),
    check(
      "attachments_size_range",
      sql`${table.sizeBytes} > 0 AND ${table.sizeBytes} <= ${sql.raw(String(MAX_ATTACHMENT_BYTES))}`
    ),
    check("attachments_sha256_length", sql`length(${table.sha256}) = 64`),
  ]
);

/** Audited actions (F5). */
export const AUDIT_ACTIONS = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "LOGIN",
  "EXPORT",
  "IMPORT",
] as const;

export const auditEvents = sqliteTable(
  "audit_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "restrict",
    }),
    action: text("action", { enum: AUDIT_ACTIONS }).notNull(),
    entity: text("entity").notNull(),
    entityId: integer("entity_id"),
    at: text("at").notNull(),
  },
  (table) => [
    index("audit_events_at_idx").on(table.at),
    check(
      "audit_events_action",
      sql`${table.action} IN (${sql.raw(AUDIT_ACTIONS.map((action) => `'${action}'`).join(", "))})`
    ),
  ]
);
