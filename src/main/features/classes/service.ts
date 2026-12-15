import { AppError } from "../../lib/app-error.ts";
import {
  assertNameFree,
  createCatalogWriter,
  exportFileName,
  requireFound,
} from "../catalog/write.ts";
import {
  deleteClass,
  familyExists,
  findClassById,
  insertClass,
  listClasses,
  listClassNames,
  listClassOptions,
  updateClass,
} from "./repository.ts";

import type {
  classCreateSchema,
  classExportSchema,
  classListQuerySchema,
  ClassOption,
  ClassRow,
  classUpdateSchema,
} from "../../../shared/schemas/class.ts";
import type { deleteByIdSchema } from "../../../shared/schemas/family.ts";
import type { IPage } from "../../../shared/schemas/paging.ts";
import type { z } from "../../../shared/zod.ts";
import type { IClock } from "../../lib/clock.ts";
import type {
  ISessionStore,
  StoreExecutor,
} from "../../session/session-store.ts";
import type { ICsvFile } from "../export/service.ts";

type Output<S extends z.ZodType> = z.output<S>;

/** What {@link createClassesService} needs. */
export interface IClassesServiceDeps {
  readonly session: ISessionStore;
  readonly clock: IClock;
}

/**
 * Classes (MASTERPLAN 4.6 `/classes`). The router lets every role read and
 * export, and editors and admins change (MASTERPLAN 4.5).
 */
export interface IClassesService {
  list: (query: Output<typeof classListQuerySchema>) => IPage<ClassRow>;
  /** Every class with its family, for pickers and filters. */
  options: () => ClassOption[];
  create: (input: Output<typeof classCreateSchema>) => ClassRow;
  /** A new family moves the class and its expenses (owner decision). */
  update: (input: Output<typeof classUpdateSchema>) => ClassRow;
  /** @throws AppError `CLASS_IN_USE` while the class has expenses (D10). */
  delete: (input: Output<typeof deleteByIdSchema>) => null;
  /** The CSV of every row matching the list's search, filter and sort. */
  csvFile: (input: Output<typeof classExportSchema>) => ICsvFile;
}

/** Creates the classes service. Electron-free. */
export function createClassesService(
  deps: IClassesServiceDeps
): IClassesService {
  const writer = createCatalogWriter({
    session: deps.session,
    clock: deps.clock,
    entity: "class",
    constraintErrors: {
      unique: "CLASS_NAME_TAKEN",
      foreignKey: "CLASS_IN_USE",
    },
  });
  const db = (): ReturnType<ISessionStore["db"]> => deps.session.db();
  const read = (id: number): ClassRow => requireFound(findClassById(db(), id));

  /** The family must still exist: it may have been deleted meanwhile. */
  function requireFamily(tx: StoreExecutor, familyId: number): void {
    if (!familyExists(tx, familyId)) {
      throw new AppError("NOT_FOUND");
    }
  }

  return {
    list: (query) => {
      const { rows, total } = listClasses(db(), query, {
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
      });
      return { rows, total, page: query.page, pageSize: query.pageSize };
    },

    options: () => listClassOptions(db()),

    create: (input) =>
      read(
        writer.write("CREATE", (tx, now) => {
          requireFamily(tx, input.familyId);
          assertNameFree(listClassNames(tx), input.name, "CLASS_NAME_TAKEN");
          return insertClass(tx, input, now);
        })
      ),

    update: (input) =>
      read(
        writer.write("UPDATE", (tx, now) => {
          requireFound(findClassById(tx, input.id));
          requireFamily(tx, input.familyId);
          assertNameFree(
            listClassNames(tx),
            input.name,
            "CLASS_NAME_TAKEN",
            input.id
          );
          updateClass(
            tx,
            input.id,
            {
              familyId: input.familyId,
              name: input.name,
              description: input.description,
            },
            now
          );
          return input.id;
        })
      ),

    delete: (input) => {
      writer.write("DELETE", (tx) => {
        const row = requireFound(findClassById(tx, input.id));
        if (row.expenseCount > 0) {
          throw new AppError("CLASS_IN_USE", {
            params: { expenses: row.expenseCount },
          });
        }
        deleteClass(tx, row.id);
        return row.id;
      });
      return null;
    },

    csvFile: (input) => {
      const { rows } = listClasses(db(), input);
      return {
        defaultName: exportFileName("classes", deps.clock),
        header: [
          "app:csv.columns.name",
          "app:csv.columns.family",
          "app:csv.columns.description",
          "app:csv.columns.expenses",
        ],
        rows: rows.map((row) => [
          row.name,
          row.familyName,
          row.description,
          row.expenseCount,
        ]),
      };
    },
  };
}
