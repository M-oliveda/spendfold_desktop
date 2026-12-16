import { describe, expect, it } from "vitest";

import { auditUrlSchema, toAuditQuery } from "./zod.ts";

describe("auditUrlSchema", () => {
  it("defaults to this month, newest first", () => {
    expect(auditUrlSchema.parse({})).toMatchObject({
      period: "thisMonth",
      direction: "desc",
      page: 1,
      pageSize: 25,
    });
  });

  it.each([
    [{ period: "custom" }, false],
    [{ period: "custom", from: "2026-12-01" }, false],
    [{ period: "custom", from: "2026-12-02", to: "2026-12-01" }, false],
    [{ period: "custom", from: "2026-12-01", to: "2026-12-01" }, true],
  ])("checks a custom period %j", (query, valid) => {
    expect(auditUrlSchema.safeParse(query).success).toBe(valid);
  });

  it("turns the address into the list query", () => {
    expect(
      toAuditQuery(
        auditUrlSchema.parse({
          period: "custom",
          from: "2026-11-01",
          to: "2026-11-30",
          userId: 2,
          action: "LOGIN",
          entity: "user",
          direction: "asc",
          page: 3,
          pageSize: 50,
        }),
        "2026-12-15"
      )
    ).toStrictEqual({
      from: "2026-11-01",
      to: "2026-11-30",
      userId: 2,
      action: "LOGIN",
      entity: "user",
      sortDirection: "asc",
      page: 3,
      pageSize: 50,
    });
  });
});
