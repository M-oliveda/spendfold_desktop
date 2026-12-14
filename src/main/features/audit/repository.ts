import { auditEvents } from "../../db/schema.ts";

import type { DbExecutor } from "../../db/client.ts";
import type { AUDIT_ACTIONS } from "../../db/schema.ts";

/** An audited action (F5). */
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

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
} as const;

/** An audit entity. */
export type AuditEntity = (typeof AUDIT_ENTITIES)[keyof typeof AUDIT_ENTITIES];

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
