import { toLocalIsoDate } from "../../../shared/dates.ts";
import { AppError } from "../../lib/app-error.ts";
import { nameKey } from "../../lib/name-key.ts";
import { withConstraintErrors } from "../../lib/sqlite-errors.ts";
import { recordAudit } from "../audit/repository.ts";

import type { AuditAction, AuditEntity } from "../../../shared/audit.ts";
import type { ErrorName } from "../../../shared/errors.ts";
import type { IClock } from "../../lib/clock.ts";
import type { ConstraintFailure } from "../../lib/sqlite-errors.ts";
import type {
  ISessionStore,
  StoreExecutor,
} from "../../session/session-store.ts";

// What the families, classes and expenses services share: a write in one
// transaction with its audit event (F5), the uniqueness check (D11) and
// export names.

/** What {@link createCatalogWriter} needs. */
export interface ICatalogWriterDeps {
  readonly session: ISessionStore;
  readonly clock: IClock;
  readonly entity: AuditEntity;
  /** The stable errors a broken constraint becomes. */
  readonly constraintErrors: Readonly<
    Partial<Record<ConstraintFailure, ErrorName>>
  >;
}

/** Runs catalog writes. */
export interface ICatalogWriter {
  /**
   * Runs `change` in one transaction with an audit event about the id it
   * returns, then returns that id. `actorId` is the signed-in account.
   */
  write: (
    action: AuditAction,
    change: (tx: StoreExecutor, now: string, actorId: number) => number
  ) => number;
}

/** Creates a catalog writer. */
export function createCatalogWriter(deps: ICatalogWriterDeps): ICatalogWriter {
  return {
    write: (action, change) => {
      const actor = deps.session.user();
      if (actor === undefined) {
        throw new AppError("SESSION_LOCKED");
      }
      return withConstraintErrors(deps.constraintErrors, () =>
        deps.session.db().transaction((tx) => {
          const now = deps.clock.now().toISOString();
          const id = change(tx, now, actor.id);
          recordAudit(tx, {
            userId: actor.id,
            action,
            entity: deps.entity,
            entityId: id,
            at: now,
          });
          return id;
        })
      );
    },
  };
}

/**
 * Throws `error` when another row than `exceptId` has `name` without regard
 * to case (D11, Unicode-aware through {@link nameKey}).
 */
export function assertNameFree(
  existing: readonly { readonly id: number; readonly name: string }[],
  name: string,
  error: ErrorName,
  exceptId?: number
): void {
  const key = nameKey(name);
  if (
    existing.some((row) => row.id !== exceptId && nameKey(row.name) === key)
  ) {
    throw new AppError(error);
  }
}

/**
 * Returns `row`, or throws `NOT_FOUND` when it is gone (deleted since the
 * list was loaded).
 */
export function requireFound<T>(row: T | undefined): T {
  if (row === undefined) {
    throw new AppError("NOT_FOUND");
  }
  return row;
}

/** The suggested file name of an export: `Spendfold-<what>-<date>.csv`. */
export function exportFileName(what: string, clock: IClock): string {
  return `Spendfold-${what}-${toLocalIsoDate(clock.now())}.csv`;
}
