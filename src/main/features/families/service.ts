import { AppError } from "../../lib/app-error.ts";
import {
  assertNameFree,
  createCatalogWriter,
  exportFileName,
  requireFound,
} from "../catalog/write.ts";
import {
  deleteFamily,
  findFamilyById,
  insertFamily,
  listFamilies,
  listFamilyNames,
  listFamilyOptions,
  updateFamily,
} from "./repository.ts";

import type {
  deleteByIdSchema,
  familyCreateSchema,
  familyExportSchema,
  familyListQuerySchema,
  FamilyOption,
  FamilyRow,
  familyUpdateSchema,
} from "../../../shared/schemas/family.ts";
import type { IPage } from "../../../shared/schemas/paging.ts";
import type { z } from "../../../shared/zod.ts";
import type { IClock } from "../../lib/clock.ts";
import type { ISessionStore } from "../../session/session-store.ts";
import type { ICsvFile } from "../export/service.ts";

type Output<S extends z.ZodType> = z.output<S>;

/** What {@link createFamiliesService} needs. */
export interface IFamiliesServiceDeps {
  readonly session: ISessionStore;
  readonly clock: IClock;
}

/**
 * Families (MASTERPLAN 4.6 `/families`). The router lets every role read and
 * export, and editors and admins change (MASTERPLAN 4.5).
 */
export interface IFamiliesService {
  list: (query: Output<typeof familyListQuerySchema>) => IPage<FamilyRow>;
  options: () => FamilyOption[];
  create: (input: Output<typeof familyCreateSchema>) => FamilyRow;
  update: (input: Output<typeof familyUpdateSchema>) => FamilyRow;
  /**
   * @throws AppError `FAMILY_IN_USE` while the family has classes (D10).
   */
  delete: (input: Output<typeof deleteByIdSchema>) => null;
  /** The CSV of every row matching the list's search and sort (MASTERPLAN 4.8). */
  csvFile: (input: Output<typeof familyExportSchema>) => ICsvFile;
}

/** Creates the families service. Electron-free. */
export function createFamiliesService(
  deps: IFamiliesServiceDeps
): IFamiliesService {
  const writer = createCatalogWriter({
    session: deps.session,
    clock: deps.clock,
    entity: "family",
    constraintErrors: {
      unique: "FAMILY_NAME_TAKEN",
      foreignKey: "FAMILY_IN_USE",
    },
  });
  const db = (): ReturnType<ISessionStore["db"]> => deps.session.db();
  const read = (id: number): FamilyRow =>
    requireFound(findFamilyById(db(), id));

  return {
    list: (query) => {
      const { rows, total } = listFamilies(db(), query, {
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
      });
      return { rows, total, page: query.page, pageSize: query.pageSize };
    },

    options: () => listFamilyOptions(db()),

    create: (input) =>
      read(
        writer.write("CREATE", (tx, now) => {
          assertNameFree(listFamilyNames(tx), input.name, "FAMILY_NAME_TAKEN");
          return insertFamily(tx, input, now);
        })
      ),

    update: (input) =>
      read(
        writer.write("UPDATE", (tx, now) => {
          requireFound(findFamilyById(tx, input.id));
          assertNameFree(
            listFamilyNames(tx),
            input.name,
            "FAMILY_NAME_TAKEN",
            input.id
          );
          updateFamily(
            tx,
            input.id,
            { name: input.name, description: input.description },
            now
          );
          return input.id;
        })
      ),

    delete: (input) => {
      writer.write("DELETE", (tx) => {
        const row = requireFound(findFamilyById(tx, input.id));
        if (row.classCount > 0) {
          throw new AppError("FAMILY_IN_USE", {
            params: { classes: row.classCount },
          });
        }
        deleteFamily(tx, row.id);
        return row.id;
      });
      return null;
    },

    csvFile: (input) => {
      const { rows } = listFamilies(db(), input);
      return {
        defaultName: exportFileName("families", deps.clock),
        header: [
          "app:csv.columns.name",
          "app:csv.columns.description",
          "app:csv.columns.classes",
          "app:csv.columns.expenses",
        ],
        rows: rows.map((row) => [
          row.name,
          row.description,
          row.classCount,
          row.expenseCount,
        ]),
      };
    },
  };
}
