import { describe, expect, it } from "vitest";

import {
  classCreateSchema,
  classExportSchema,
  classListQuerySchema,
  classPageSchema,
  classUpdateSchema,
} from "./class.ts";
import {
  catalogNameSchema,
  deleteByIdSchema,
  descriptionSchema,
  familyCreateSchema,
  familyExportSchema,
  familyListQuerySchema,
  familyUpdateSchema,
} from "./family.ts";
import {
  DEFAULT_PAGE_SIZE,
  exportResultSchema,
  pagedSchema,
  searchSchema,
} from "./paging.ts";

import type { z } from "../zod.ts";

function messages(result: z.ZodSafeParseResult<unknown>): string[] {
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.message);
}

describe("catalog names (MASTERPLAN 4.3, D11)", () => {
  it("trims and NFC-normalizes", () => {
    expect(catalogNameSchema.parse("  Educación ")).toBe("Educación");
  });

  it("needs 1 to 80 characters, counted as code points", () => {
    expect(messages(catalogNameSchema.safeParse("   "))).toStrictEqual([
      "required",
    ]);
    expect(catalogNameSchema.parse("é".repeat(80))).toHaveLength(80);
    expect(catalogNameSchema.parse("😀".repeat(80))).toHaveLength(160);
    expect(messages(catalogNameSchema.safeParse("x".repeat(81)))).toContain(
      "nameTooLong"
    );
    expect(messages(catalogNameSchema.safeParse("x".repeat(400)))).toContain(
      "nameTooLong"
    );
  });
});

describe("descriptions", () => {
  it("turns empty or missing text into null", () => {
    expect(descriptionSchema.parse(undefined)).toBeNull();
    expect(descriptionSchema.parse(null)).toBeNull();
    expect(descriptionSchema.parse("  ")).toBeNull();
    expect(descriptionSchema.parse(" Rent ")).toBe("Rent");
  });

  it("allows up to 500 characters", () => {
    expect(descriptionSchema.parse("x".repeat(500))).toHaveLength(500);
    expect(messages(descriptionSchema.safeParse("x".repeat(501)))).toContain(
      "descriptionTooLong"
    );
    expect(messages(descriptionSchema.safeParse("x".repeat(2001)))).toContain(
      "descriptionTooLong"
    );
  });
});

describe("list queries", () => {
  it("fills the defaults", () => {
    expect(familyListQuerySchema.parse({})).toStrictEqual({
      sort: "name",
      direction: "asc",
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
    });
    expect(classListQuerySchema.parse({ familyId: 3 })).toMatchObject({
      familyId: 3,
      sort: "name",
    });
  });

  it("drops an empty search and trims the rest", () => {
    expect(searchSchema.parse("   ")).toBeUndefined();
    expect(searchSchema.parse(" rent ")).toBe("rent");
    expect(searchSchema.safeParse("x".repeat(81)).success).toBe(false);
  });

  it("accepts only the listed sorts and page sizes", () => {
    expect(familyListQuerySchema.safeParse({ sort: "id" }).success).toBe(false);
    expect(classListQuerySchema.safeParse({ sort: "family" }).success).toBe(
      true
    );
    expect(familyListQuerySchema.safeParse({ pageSize: 10 }).success).toBe(
      false
    );
    expect(familyListQuerySchema.safeParse({ page: 0 }).success).toBe(false);
    expect(
      familyListQuerySchema.safeParse({ sort: "name; DROP TABLE" }).success
    ).toBe(false);
  });

  it("exports without paging", () => {
    expect(familyExportSchema.safeParse({ page: 2 }).success).toBe(false);
    expect(classExportSchema.parse({ direction: "desc" })).toStrictEqual({
      sort: "name",
      direction: "desc",
    });
  });
});

describe("changes", () => {
  it("validates new and changed families", () => {
    expect(familyCreateSchema.parse({ name: " Home " })).toStrictEqual({
      name: "Home",
      description: null,
    });
    expect(
      familyUpdateSchema.safeParse({ id: 0, name: "Home", description: "" })
        .success
    ).toBe(false);
    expect(
      familyCreateSchema.safeParse({ name: "Home", extra: true }).success
    ).toBe(false);
  });

  it("needs a family for a class", () => {
    expect(classCreateSchema.safeParse({ name: "Rent" }).success).toBe(false);
    expect(
      classUpdateSchema.parse({ id: 1, familyId: 2, name: "Rent" })
    ).toStrictEqual({ id: 1, familyId: 2, name: "Rent", description: null });
  });

  it("deletes by a positive id", () => {
    expect(deleteByIdSchema.safeParse({ id: -1 }).success).toBe(false);
    expect(deleteByIdSchema.parse({ id: 4 })).toStrictEqual({ id: 4 });
  });
});

describe("pages and exports", () => {
  it("checks a page of rows", () => {
    expect(
      classPageSchema.safeParse({
        rows: [],
        total: 0,
        page: 1,
        pageSize: 25,
      }).success
    ).toBe(true);
    expect(
      pagedSchema(exportResultSchema).safeParse({
        rows: [{ saved: true }],
        total: -1,
        page: 1,
        pageSize: 25,
      }).success
    ).toBe(false);
  });
});
