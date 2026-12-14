import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ipcContract } from "../../../shared/ipc/contract.ts";
import {
  classExportSchema,
  classListQuerySchema,
} from "../../../shared/schemas/class.ts";
import { CALL_CONTEXT, createCatalogWorld } from "../../test/catalog.ts";
import { createClassesHandlers } from "./handlers.ts";

import type { ClassListQuery } from "../../../shared/schemas/class.ts";
import type { ICatalogWorld } from "../../test/catalog.ts";

// Integration tests on a real encrypted data folder (MASTERPLAN 7).
let catalog: ICatalogWorld;
let hogar: number;
let ocio: number;

beforeEach(async () => {
  catalog = await createCatalogWorld();
  hogar = catalog.families.create({ name: "Hogar", description: null }).id;
  ocio = catalog.families.create({ name: "Ocio", description: null }).id;
});

afterEach(async () => {
  await catalog.world.cleanup();
});

function create(familyId: number, name: string, description?: string): number {
  return catalog.classes.create({
    familyId,
    name,
    description: description ?? null,
  }).id;
}

function list(
  query: ClassListQuery = {}
): ReturnType<ICatalogWorld["classes"]["list"]> {
  return catalog.classes.list(classListQuerySchema.parse(query));
}

function names(query: ClassListQuery = {}): string[] {
  return list(query).rows.map((row) => row.name);
}

describe("creating and changing classes", () => {
  it("creates a class in a family and audits it", () => {
    const row = catalog.classes.create({
      familyId: hogar,
      name: "Luz",
      description: "Factura",
    });
    expect(row).toStrictEqual({
      id: row.id,
      name: "Luz",
      description: "Factura",
      familyId: hogar,
      familyName: "Hogar",
      expenseCount: 0,
      createdAt: "2026-12-14T10:00:00.000Z",
      updatedAt: "2026-12-14T10:00:00.000Z",
    });
    expect(catalog.audit().at(-1)).toStrictEqual({
      action: "CREATE",
      entity: "class",
      entityId: row.id,
    });
  });

  it("keeps class names unique across families, beyond ASCII (D11)", () => {
    create(hogar, "Calefacción");
    expect(() => create(ocio, "CALEFACCIÓN")).toThrow(
      expect.objectContaining({ code: "SPF-2005" }) as Error
    );
  });

  it("refuses a family that is gone", () => {
    expect(() => create(99, "Luz")).toThrow(
      expect.objectContaining({ code: "SPF-2008" }) as Error
    );
    const id = create(hogar, "Luz");
    expect(() =>
      catalog.classes.update({
        id,
        familyId: 99,
        name: "Luz",
        description: null,
      })
    ).toThrow(expect.objectContaining({ code: "SPF-2008" }) as Error);
  });

  it("renames and moves a class with its expenses (owner decision)", () => {
    const id = create(hogar, "Luz");
    create(hogar, "Agua");
    catalog.addExpense(id);
    const moved = catalog.classes.update({
      id,
      familyId: ocio,
      name: "LUZ",
      description: "Movida",
    });
    expect(moved).toMatchObject({
      familyId: ocio,
      familyName: "Ocio",
      name: "LUZ",
      description: "Movida",
      expenseCount: 1,
    });
    expect(
      catalog.families.options().map((family) => family.name)
    ).toStrictEqual(["Hogar", "Ocio"]);
    expect(() =>
      catalog.classes.update({
        id,
        familyId: ocio,
        name: "agua",
        description: null,
      })
    ).toThrow(expect.objectContaining({ code: "SPF-2005" }) as Error);
    expect(() =>
      catalog.classes.update({
        id: 99,
        familyId: ocio,
        name: "X",
        description: null,
      })
    ).toThrow(expect.objectContaining({ code: "SPF-2008" }) as Error);
  });

  it("deletes an unused class and refuses one with expenses (D10)", () => {
    const unused = create(hogar, "Agua");
    const used = create(hogar, "Luz");
    catalog.addExpense(used);
    catalog.addExpense(used);

    expect(catalog.classes.delete({ id: unused })).toBeNull();
    expect(catalog.audit().at(-1)).toStrictEqual({
      action: "DELETE",
      entity: "class",
      entityId: unused,
    });
    expect(() => catalog.classes.delete({ id: used })).toThrow(
      expect.objectContaining({
        code: "SPF-2007",
        params: { expenses: 2 },
      }) as Error
    );
    expect(() => catalog.classes.delete({ id: unused })).toThrow(
      expect.objectContaining({ code: "SPF-2008" }) as Error
    );
    expect(names()).toStrictEqual(["Luz"]);
  });
});

describe("listing classes", () => {
  beforeEach(() => {
    const luz = create(hogar, "Luz", "Factura mensual");
    create(hogar, "agua");
    const cine = create(ocio, "Cine");
    catalog.addExpense(luz);
    catalog.addExpense(cine);
    catalog.addExpense(cine);
  });

  it("sorts by name, family and expenses", () => {
    expect(names()).toStrictEqual(["agua", "Cine", "Luz"]);
    expect(names({ sort: "family", direction: "desc" })).toStrictEqual([
      "Cine",
      "agua",
      "Luz",
    ]);
    expect(names({ sort: "expenseCount", direction: "desc" })).toStrictEqual([
      "Cine",
      "Luz",
      "agua",
    ]);
  });

  it("filters by family and searches names and descriptions", () => {
    expect(names({ familyId: hogar })).toStrictEqual(["agua", "Luz"]);
    expect(list({ familyId: hogar }).total).toBe(2);
    expect(names({ search: "MENSUAL" })).toStrictEqual(["Luz"]);
    expect(names({ familyId: ocio, search: "luz" })).toStrictEqual([]);
  });

  it("pages in SQL with the total", () => {
    const page = list({ page: 2, pageSize: 25 });
    expect(page).toStrictEqual({ rows: [], total: 3, page: 2, pageSize: 25 });
  });

  it("builds the CSV of every matching row", () => {
    expect([
      catalog.classes.csvFile(classExportSchema.parse({ familyId: hogar })),
    ]).toStrictEqual([
      {
        defaultName: "Spendfold-classes-2026-12-14.csv",
        header: [
          "app:csv.columns.name",
          "app:csv.columns.family",
          "app:csv.columns.description",
          "app:csv.columns.expenses",
        ],
        rows: [
          ["agua", "Hogar", null, 0],
          ["Luz", "Hogar", "Factura mensual", 1],
        ],
      },
    ]);
  });
});

describe("classes channels", () => {
  it("lets every role read and export, and editors change (MASTERPLAN 4.5)", () => {
    expect(ipcContract["classes:list"].access).toBe("VIEWER");
    expect(ipcContract["classes:options"].access).toBe("VIEWER");
    expect(ipcContract["classes:exportCsv"].access).toBe("VIEWER");
    expect(ipcContract["classes:create"].access).toBe("EDITOR");
    expect(ipcContract["classes:update"].access).toBe("EDITOR");
    expect(ipcContract["classes:delete"].access).toBe("EDITOR");
  });

  it("passes each call to the service", async () => {
    const handlers = createClassesHandlers(catalog.classes, catalog.exporter);
    const created = await handlers["classes:create"](
      { familyId: hogar, name: "Luz", description: null },
      CALL_CONTEXT
    );
    await handlers["classes:update"](
      { id: created.id, familyId: ocio, name: "Luz", description: null },
      CALL_CONTEXT
    );
    expect(
      (
        await handlers["classes:list"](
          classListQuerySchema.parse({}),
          CALL_CONTEXT
        )
      ).total
    ).toBe(1);
    await handlers["classes:exportCsv"](
      classExportSchema.parse({}),
      CALL_CONTEXT
    );
    expect(catalog.saved).toHaveLength(1);
    expect(handlers["classes:options"](undefined, CALL_CONTEXT)).toStrictEqual([
      { id: created.id, name: "Luz", familyId: ocio, familyName: "Ocio" },
    ]);
    expect(
      await handlers["classes:delete"]({ id: created.id }, CALL_CONTEXT)
    ).toBeNull();
  });
});

describe("class options", () => {
  it("lists every class by family name, then class name, without regard to ASCII case", () => {
    const luz = create(hogar, "luz");
    const agua = create(hogar, "Agua");
    const cine = create(ocio, "Cine");
    const zoo = create(ocio, "zoo");
    const aire = create(
      catalog.families.create({ name: "aire libre", description: null }).id,
      "Parque"
    );
    expect(catalog.classes.options().map((option) => option.id)).toStrictEqual([
      aire,
      agua,
      luz,
      cine,
      zoo,
    ]);
    expect(catalog.classes.options()[1]).toStrictEqual({
      id: agua,
      name: "Agua",
      familyId: hogar,
      familyName: "Hogar",
    });
  });
});
