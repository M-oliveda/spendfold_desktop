import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { fromIsoDate } from "../../../shared/dates.ts";
import {
  auditExportSchema,
  auditListQuerySchema,
} from "../../../shared/schemas/audit.ts";
import { auditEvents } from "../../db/schema.ts";
import { CALL_CONTEXT, createCatalogWorld } from "../../test/catalog.ts";
import { createAuditHandlers } from "./handlers.ts";
import { recordAudit } from "./repository.ts";
import { createAuditService, localDaysToUtc } from "./service.ts";

import type { AuditListQuery } from "../../../shared/schemas/audit.ts";
import type { ICatalogWorld } from "../../test/catalog.ts";
import type { IAuditService } from "./service.ts";

// Integration tests on a real encrypted data folder (MASTERPLAN 7).
let w: ICatalogWorld;
let service: IAuditService;
let adminId: number;

/** An instant `minutes` after local midnight of `day`, as stored. */
function at(day: string, minutes = 0): string {
  return new Date(fromIsoDate(day).getTime() + minutes * 60_000).toISOString();
}

beforeEach(async () => {
  w = await createCatalogWorld();
  service = createAuditService({
    session: w.world.session,
    clock: w.world.clock,
  });
  adminId = w.world.session.user()?.id ?? 0;
  const db = w.world.session.db();
  // Only the events of these tests.
  db.delete(auditEvents).run();
  const events = [
    { day: "2026-11-30", minutes: 1439, action: "UPDATE", entity: "family" },
    { day: "2026-12-01", minutes: 0, action: "CREATE", entity: "family" },
    { day: "2026-12-15", minutes: 600, action: "LOGIN", entity: "user" },
    { day: "2026-12-31", minutes: 1439, action: "EXPORT", entity: "backup" },
    { day: "2027-01-01", minutes: 0, action: "DELETE", entity: "family" },
  ] as const;
  for (const event of events) {
    recordAudit(db, {
      userId: adminId,
      action: event.action,
      entity: event.entity,
      entityId: event.entity === "backup" ? null : 7,
      at: at(event.day, event.minutes),
    });
  }
  // An event of the app itself, without an account.
  recordAudit(db, {
    userId: null,
    action: "IMPORT",
    entity: "backup",
    entityId: null,
    at: at("2026-12-15", 600),
  });
});

afterEach(async () => {
  await w.world.cleanup();
});

function list(
  query: Partial<AuditListQuery> = {}
): ReturnType<IAuditService["list"]> {
  return service.list(
    auditListQuerySchema.parse({
      from: "2026-12-01",
      to: "2026-12-31",
      ...query,
    })
  );
}

describe("localDaysToUtc", () => {
  it("covers whole local days", () => {
    const range = localDaysToUtc("2026-12-01", "2026-12-31");
    expect(range.fromAt).toBe(fromIsoDate("2026-12-01").toISOString());
    expect(range.beforeAt).toBe(fromIsoDate("2027-01-01").toISOString());
  });
});

describe("audit:list", () => {
  it("lists the period's events newest first, with the account's name", () => {
    const page = list();
    expect(page.total).toBe(4);
    expect(page.rows.map((row) => row.action)).toStrictEqual([
      "EXPORT",
      "IMPORT",
      "LOGIN",
      "CREATE",
    ]);
    expect(page.rows[0]).toMatchObject({
      entity: "backup",
      entityId: null,
      userId: adminId,
      userName: "Ana Pérez",
    });
    expect(page.rows[1]).toMatchObject({ userId: null, userName: null });
  });

  it("sorts oldest first and pages", () => {
    const page = list({ sortDirection: "asc", pageSize: 25, page: 1 });
    expect(page.rows[0]?.action).toBe("CREATE");
    expect(list({ page: 2 })).toMatchObject({ rows: [], total: 4, page: 2 });
  });

  it("filters by account, action and entity", () => {
    expect(list({ userId: adminId }).total).toBe(3);
    expect(list({ action: "LOGIN" }).rows.map((row) => row.entity)).toEqual([
      "user",
    ]);
    expect(list({ entity: "backup" }).total).toBe(2);
    expect(
      list({ from: "2026-11-01", to: "2027-01-31", entity: "family" }).total
    ).toBe(3);
  });

  it("refuses a reversed period", () => {
    expect(
      auditListQuerySchema.safeParse({ from: "2026-12-02", to: "2026-12-01" })
        .error?.issues[0]?.message
    ).toBe("rangeReversed");
  });
});

describe("audit:exportCsv", () => {
  it("exports every matching event with stable codes", async () => {
    const saved: unknown[] = [];
    const handlers = createAuditHandlers(service, {
      save: (file) => {
        saved.push(file);
        return Promise.resolve({ saved: true });
      },
    });
    expect(
      await handlers["audit:exportCsv"](
        auditExportSchema.parse({
          from: "2026-12-15",
          to: "2026-12-15",
          sortDirection: "asc",
        }),
        CALL_CONTEXT
      )
    ).toStrictEqual({ saved: true });
    expect(saved).toStrictEqual([
      {
        defaultName: "Spendfold-audit-2026-12-14.csv",
        header: [
          "app:csv.columns.time",
          "app:csv.columns.userId",
          "app:csv.columns.user",
          "app:csv.columns.action",
          "app:csv.columns.entity",
          "app:csv.columns.entityId",
        ],
        rows: [
          [at("2026-12-15", 600), adminId, "Ana Pérez", "LOGIN", "user", 7],
          [at("2026-12-15", 600), null, null, "IMPORT", "backup", null],
        ],
      },
    ]);
    const page = await handlers["audit:list"](
      auditListQuerySchema.parse({ from: "2026-12-15", to: "2026-12-15" }),
      CALL_CONTEXT
    );
    expect(page.total).toBe(2);
  });
});
