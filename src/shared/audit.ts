import { z } from "./zod.ts";

// The audit log (F5, MASTERPLAN 4.3 `audit_events`). Main writes the events;
// the admin's `/audit` screen filters by these lists, so they live here.

/** Audited actions; the database CHECK constraint mirrors this list. */
export const AUDIT_ACTIONS = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "LOGIN",
  "EXPORT",
  "IMPORT",
] as const;

/** An audited action. */
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** Validates an audited action. */
export const auditActionSchema = z.enum(AUDIT_ACTIONS);

/**
 * What an event is about. Phase 5 reuses the existing actions and tells
 * account events apart by entity, so no migration is needed (owner
 * decision): a password change is `UPDATE` on `user_password`.
 */
export const AUDIT_ENTITIES = {
  user: "user",
  userPassword: "user_password",
  recoveryKey: "recovery_key",
  settings: "settings",
  family: "family",
  class: "class",
  /** An expense; its attachments change with it (owner decision, Phase 7). */
  expense: "expense",
  /** A backup export or import (owner decision, Phase 9). */
  backup: "backup",
} as const;

/** An audit entity. */
export type AuditEntity = (typeof AUDIT_ENTITIES)[keyof typeof AUDIT_ENTITIES];

/** Every audit entity, for filters. */
export const AUDIT_ENTITY_VALUES = Object.values(AUDIT_ENTITIES) as [
  AuditEntity,
  ...AuditEntity[],
];

/** Validates an audit entity. */
export const auditEntitySchema = z.enum(AUDIT_ENTITY_VALUES);
