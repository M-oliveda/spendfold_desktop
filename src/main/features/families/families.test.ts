import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ipcContract } from "../../../shared/ipc/contract.ts";
import {
  familyExportSchema,
  familyListQuerySchema,
} from "../../../shared/schemas/family.ts";
import { CALL_CONTEXT, createCatalogWorld } from "../../test/catalog.ts";
import { createFamiliesHandlers } from "./handlers.ts";

import type { FamilyListQuery } from "../../../shared/schemas/family.ts";
import type { ICatalogWorld } from "../../test/catalog.ts";

// Integration tests on a real encrypted data folder (MASTERPLAN 7).
let catalog: ICatalogWorld;

beforeEach(async () => {
  catalog = await createCatalogWorld();
});

afterEach(async () => {
  await catalog.world.cleanup();
});

function create(name: string, description?: string): number {
  return catalog.families.create({
    name,
    description: description ?? null,
  }).id;
}

function list(
  query: FamilyListQuery = {}
): ReturnType<ICatalogWorld["families"]["list"]> {
  return catalog.families.list(familyListQuerySchema.parse(query));
}

function names(query: FamilyListQuery = {}): string[] {
  return list(query).rows.map((row) => row.name);
}

describe("creating and changing families", () => {
  it("creates a family with empty counts and audits it", () => {
    const row = catalog.families.create({ name: "Hogar", description: "Casa" });
    expect(row).toStrictEqual({
      id: row.id,
      name: "Hogar",
      description: "Casa",
      classCount: 0,
      expenseCount: 0,
      createdAt: "2026-12-14T10:00:00.000Z",
      updatedAt: "2026-12-14T10:00:00.000Z",
    });
    expect(catalog.audit().at(-1)).toStrictEqual({
      action: "CREATE",
      entity: "family",
      entityId: row.id,
    });
  });

  it("refuses a name taken without regard to case, also beyond ASCII (D11)", () => {
    create("Educación");
    expect(() => create("EDUCACIÓN")).toThrow(
      expect.objectContaining({ code: "SPF-2004" }) as Error
    );
    expect(() => create("educación".normalize("NFD"))).toThrow(
      expect.objectContaining({ code: "SPF-2004" }) as Error
    );
    expect(names()).toStrictEqual(["Educación"]);
  });

  it("renames a family, also to another case of its own name", () => {
    const id = create("Hogar");
    create("Ocio");
    clockTick();
    const renamed = catalog.families.update({
      id,
      name: "HOGAR",
      description: "Todo",
    });
    expect(renamed).toMatchObject({
      name: "HOGAR",
      description: "Todo",
      updatedAt: "2026-12-14T10:01:00.000Z",
    });
    expect(() =>
      catalog.families.update({ id, name: "ocio", description: null })
    ).toThrow(expect.objectContaining({ code: "SPF-2004" }) as Error);
    expect(catalog.audit().at(-1)).toMatchObject({
      action: "UPDATE",
      entityId: id,
    });
  });

  it("answers NOT_FOUND for a family that is gone", () => {
    expect(() =>
      catalog.families.update({ id: 99, name: "X", description: null })
    ).toThrow(expect.objectContaining({ code: "SPF-2008" }) as Error);
    expect(() => catalog.families.delete({ id: 99 })).toThrow(
      expect.objectContaining({ code: "SPF-2008" }) as Error
    );
  });

  it("deletes an unused family and audits it", () => {
    const id = create("Hogar");
    expect(catalog.families.delete({ id })).toBeNull();
    expect(names()).toStrictEqual([]);
    expect(catalog.audit().at(-1)).toStrictEqual({
      action: "DELETE",
      entity: "family",
      entityId: id,
    });
  });

  it("refuses to delete a family with classes (D10)", () => {
    const id = create("Hogar");
    catalog.classes.create({ familyId: id, name: "Luz", description: null });
    expect(() => catalog.families.delete({ id })).toThrow(
      expect.objectContaining({
        code: "SPF-2006",
        params: { classes: 1 },
      }) as Error
    );
    expect(names()).toStrictEqual(["Hogar"]);
  });

  it("needs a signed-in session", () => {
    catalog.world.session.lock("manual");
    expect(() => create("Hogar")).toThrow(
      expect.objectContaining({ code: "SPF-3001" }) as Error
    );
  });
});

function clockTick(): void {
  catalog.world.clock.advance(60_000);
}

describe("listing families", () => {
  beforeEach(() => {
    const hogar = create("Hogar", "Casa y servicios");
    const ocio = create("ocio");
    create("Ahorro 50%_x");
    const luz = catalog.classes.create({
      familyId: hogar,
      name: "Luz",
      description: null,
    }).id;
    catalog.classes.create({
      familyId: hogar,
      name: "Agua",
      description: null,
    });
    const cine = catalog.classes.create({
      familyId: ocio,
      name: "Cine",
      description: null,
    }).id;
    catalog.addExpense(luz);
    catalog.addExpense(cine);
    catalog.addExpense(cine);
    catalog.addExpense(cine);
  });

  it("sorts by name without regard to case, both ways", () => {
    expect(names()).toStrictEqual(["Ahorro 50%_x", "Hogar", "ocio"]);
    expect(names({ direction: "desc" })).toStrictEqual([
      "ocio",
      "Hogar",
      "Ahorro 50%_x",
    ]);
  });

  it("counts classes and expenses and sorts by them", () => {
    expect(
      list().rows.map((row) => [row.name, row.classCount, row.expenseCount])
    ).toStrictEqual([
      ["Ahorro 50%_x", 0, 0],
      ["Hogar", 2, 1],
      ["ocio", 1, 3],
    ]);
    expect(names({ sort: "classCount", direction: "desc" })).toStrictEqual([
      "Hogar",
      "ocio",
      "Ahorro 50%_x",
    ]);
    expect(names({ sort: "expenseCount", direction: "desc" })).toStrictEqual([
      "ocio",
      "Hogar",
      "Ahorro 50%_x",
    ]);
  });

  it("searches names and descriptions as plain text", () => {
    expect(names({ search: "CASA" })).toStrictEqual(["Hogar"]);
    expect(names({ search: "%" })).toStrictEqual(["Ahorro 50%_x"]);
    expect(names({ search: "_" })).toStrictEqual(["Ahorro 50%_x"]);
    expect(names({ search: "zzz" })).toStrictEqual([]);
    expect(list({ search: "o" }).total).toBe(3);
  });

  it("pages in SQL with the total", () => {
    for (let index = 0; index < 30; index += 1) {
      create(`Familia ${String(index).padStart(2, "0")}`);
    }
    const second = list({ page: 2, pageSize: 25 });
    expect(second.total).toBe(33);
    expect(second.rows).toHaveLength(8);
    expect(second).toMatchObject({ page: 2, pageSize: 25 });
    expect(list({ page: 9 }).rows).toStrictEqual([]);
  });

  it("lists every family for selects", () => {
    expect(catalog.families.options().map((row) => row.name)).toStrictEqual([
      "Ahorro 50%_x",
      "Hogar",
      "ocio",
    ]);
  });

  it("builds the CSV of every matching row", () => {
    expect([
      catalog.families.csvFile({
        search: "o",
        sort: "expenseCount",
        direction: "desc",
      }),
    ]).toStrictEqual([
      {
        defaultName: "Spendfold-families-2026-12-14.csv",
        header: [
          "app:csv.columns.name",
          "app:csv.columns.description",
          "app:csv.columns.classes",
          "app:csv.columns.expenses",
        ],
        rows: [
          ["ocio", null, 1, 3],
          ["Hogar", "Casa y servicios", 2, 1],
          ["Ahorro 50%_x", null, 0, 0],
        ],
      },
    ]);
  });
});

describe("families channels", () => {
  it("lets every role read and export, and editors change (MASTERPLAN 4.5)", () => {
    expect(ipcContract["families:list"].access).toBe("VIEWER");
    expect(ipcContract["families:options"].access).toBe("VIEWER");
    expect(ipcContract["families:exportCsv"].access).toBe("VIEWER");
    expect(ipcContract["families:create"].access).toBe("EDITOR");
    expect(ipcContract["families:update"].access).toBe("EDITOR");
    expect(ipcContract["families:delete"].access).toBe("EDITOR");
  });

  it("passes each call to the service", async () => {
    const handlers = createFamiliesHandlers(catalog.families, catalog.exporter);
    const context = CALL_CONTEXT;
    const created = await handlers["families:create"](
      { name: "Hogar", description: null },
      context
    );
    await handlers["families:update"](
      { id: created.id, name: "Casa", description: null },
      context
    );
    expect(
      (
        await handlers["families:list"](
          familyListQuerySchema.parse({}),
          context
        )
      ).rows
    ).toHaveLength(1);
    expect(await handlers["families:options"](undefined, context)).toHaveLength(
      1
    );
    await handlers["families:exportCsv"](familyExportSchema.parse({}), context);
    expect(catalog.saved).toHaveLength(1);
    expect(
      await handlers["families:delete"]({ id: created.id }, context)
    ).toBeNull();
  });
});
