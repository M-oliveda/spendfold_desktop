import { toDecimalString } from "../../../shared/money.ts";
import { AppError } from "../../lib/app-error.ts";
import {
  listAttachmentHashes,
  listAttachments,
} from "../attachments/repository.ts";
import {
  applyAttachmentChange,
  prepareUploads,
} from "../attachments/uploads.ts";
import {
  createCatalogWriter,
  exportFileName,
  requireFound,
} from "../catalog/write.ts";
import { readCurrency } from "../settings/repository.ts";
import {
  classExists,
  deleteExpense,
  findExpenseById,
  insertExpense,
  listExpenses,
  summarizeExpenses,
  updateExpense,
} from "./repository.ts";

import type {
  ExpenseDetail,
  expenseCreateSchema,
  expenseExportSchema,
  expenseIdSchema,
  expenseListQuerySchema,
  expenseUpdateSchema,
  IExpensePage,
} from "../../../shared/schemas/expense.ts";
import type { z } from "../../../shared/zod.ts";
import type { IClock } from "../../lib/clock.ts";
import type {
  ISessionStore,
  StoreExecutor,
} from "../../session/session-store.ts";
import type { ICsvFile } from "../export/service.ts";

type Output<S extends z.ZodType> = z.output<S>;

/** What {@link createExpensesService} needs. */
export interface IExpensesServiceDeps {
  readonly session: ISessionStore;
  readonly clock: IClock;
}

/**
 * Expenses (MASTERPLAN 4.6 `/expenses`). The router lets every role read
 * and export, and editors and admins change (MASTERPLAN 4.5). An expense,
 * its attachments and its audit event are written in one transaction
 * (MASTERPLAN 4.3).
 */
export interface IExpensesService {
  /** One page and the totals of every matching expense. */
  list: (query: Output<typeof expenseListQuerySchema>) => IExpensePage;
  /** An expense with its attachments (without their content). */
  get: (input: Output<typeof expenseIdSchema>) => ExpenseDetail;
  /**
   * @throws AppError `NOT_FOUND` when the class is gone, or an attachment
   *   error (`SPF-4002` to `SPF-4005`).
   */
  create: (input: Output<typeof expenseCreateSchema>) => ExpenseDetail;
  /**
   * Replaces the values and adds and removes attachments.
   *
   * @throws AppError `NOT_FOUND` when the expense, the class or an
   *   attachment to remove is gone, or an attachment error.
   */
  update: (input: Output<typeof expenseUpdateSchema>) => ExpenseDetail;
  /** Deletes the expense and its attachments. */
  delete: (input: Output<typeof expenseIdSchema>) => null;
  /** The CSV of every expense matching the list's filters and sort. */
  csvFile: (input: Output<typeof expenseExportSchema>) => ICsvFile;
}

/** Creates the expenses service. Electron-free. */
export function createExpensesService(
  deps: IExpensesServiceDeps
): IExpensesService {
  const writer = createCatalogWriter({
    session: deps.session,
    clock: deps.clock,
    entity: "expense",
    // The class was deleted between the check and the write.
    constraintErrors: { foreignKey: "NOT_FOUND" },
  });
  const db = (): ReturnType<ISessionStore["db"]> => deps.session.db();

  function detail(id: number): ExpenseDetail {
    const row = requireFound(findExpenseById(db(), id));
    return { ...row, attachments: listAttachments(db(), id) };
  }

  /** The class must still exist: it may have been deleted meanwhile. */
  function requireClass(tx: StoreExecutor, classId: number): void {
    if (!classExists(tx, classId)) {
      throw new AppError("NOT_FOUND");
    }
  }

  return {
    list: (query) => {
      const rows = listExpenses(db(), query, {
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
      });
      const summary = summarizeExpenses(db(), query);
      return {
        rows,
        total: summary.count,
        page: query.page,
        pageSize: query.pageSize,
        summary,
      };
    },

    get: (input) => detail(input.id),

    create: (input) => {
      const files = prepareUploads(input.attachments);
      return detail(
        writer.write("CREATE", (tx, now, actorId) => {
          requireClass(tx, input.classId);
          const id = insertExpense(
            tx,
            {
              classId: input.classId,
              spentOn: input.spentOn,
              amountMinor: input.amountMinor,
              receiptNumber: input.receiptNumber,
              notes: input.notes,
              createdBy: actorId,
            },
            now
          );
          applyAttachmentChange(
            tx,
            id,
            { existing: [], removeIds: [], add: files },
            now
          );
          return id;
        })
      );
    },

    update: (input) => {
      const files = prepareUploads(input.addAttachments);
      return detail(
        writer.write("UPDATE", (tx, now) => {
          requireFound(findExpenseById(tx, input.id));
          requireClass(tx, input.classId);
          applyAttachmentChange(
            tx,
            input.id,
            {
              existing: listAttachmentHashes(tx, input.id),
              removeIds: input.removeAttachmentIds,
              add: files,
            },
            now
          );
          updateExpense(
            tx,
            input.id,
            {
              classId: input.classId,
              spentOn: input.spentOn,
              amountMinor: input.amountMinor,
              receiptNumber: input.receiptNumber,
              notes: input.notes,
            },
            now
          );
          return input.id;
        })
      );
    },

    delete: (input) => {
      writer.write("DELETE", (tx) => {
        requireFound(findExpenseById(tx, input.id));
        deleteExpense(tx, input.id);
        return input.id;
      });
      return null;
    },

    csvFile: (input) => {
      const currency = readCurrency(db());
      return {
        defaultName: exportFileName("expenses", deps.clock),
        header: [
          "app:csv.columns.date",
          "app:csv.columns.family",
          "app:csv.columns.class",
          "app:csv.columns.amount",
          "app:csv.columns.currency",
          "app:csv.columns.receiptNumber",
          "app:csv.columns.notes",
          "app:csv.columns.attachments",
        ],
        // ISO dates and plain decimals ("1234.56") read the same in every
        // spreadsheet and locale; the currency has its own column.
        rows: listExpenses(db(), input).map((row) => [
          row.spentOn,
          row.familyName,
          row.className,
          toDecimalString(row.amountMinor, currency),
          currency,
          row.receiptNumber,
          row.notes,
          row.attachmentCount,
        ]),
      };
    },
  };
}
