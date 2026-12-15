import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
} from "@tanstack/react-query";

import {
  CLASSES_QUERY_KEY,
  EXPENSES_QUERY_KEY,
  useCatalogMutation,
} from "@/features/families/hooks.ts";
import { unwrap } from "@/lib/ipc.ts";

import type { IPrintRequest } from "@/components/print/print-actions.tsx";
import type {
  AttachmentContent,
  AttachmentIdInput,
} from "@shared/schemas/attachment.ts";
import type { ClassOption } from "@shared/schemas/class.ts";
import type {
  ExpenseCreateInput,
  ExpenseDetail,
  ExpenseExportInput,
  ExpenseIdInput,
  ExpenseListQuery,
  ExpenseUpdateInput,
  IExpensePage,
} from "@shared/schemas/expense.ts";
import type { ExportResult } from "@shared/schemas/paging.ts";
import type { PrintResult } from "@shared/schemas/print.ts";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

/** One page of expenses with the totals; the last page stays while the next loads. */
export function useExpenses(
  query: ExpenseListQuery
): UseQueryResult<IExpensePage> {
  return useQuery({
    queryKey: [...EXPENSES_QUERY_KEY, "list", query],
    queryFn: () => unwrap(window.spendfold.expenses.list(query)),
    placeholderData: keepPreviousData,
  });
}

/** One expense with its attachments, for the side sheet. */
export function useExpense(
  id: number | undefined
): UseQueryResult<ExpenseDetail> {
  return useQuery({
    queryKey: [...EXPENSES_QUERY_KEY, "detail", id],
    queryFn:
      id === undefined
        ? skipToken
        : () => unwrap(window.spendfold.expenses.get({ id })),
  });
}

/** Every class with its family (`classes:options`), for the class picker. */
export function useClassOptions(): UseQueryResult<ClassOption[]> {
  return useQuery({
    queryKey: [...CLASSES_QUERY_KEY, "options"],
    queryFn: () => unwrap(window.spendfold.classes.options()),
  });
}

/** `expenses:create`; refreshes expenses and the catalog's counts. */
export function useCreateExpense(): UseMutationResult<
  ExpenseDetail,
  Error,
  ExpenseCreateInput
> {
  return useCatalogMutation((input: ExpenseCreateInput) =>
    unwrap(window.spendfold.expenses.create(input))
  );
}

/** `expenses:update`. */
export function useUpdateExpense(): UseMutationResult<
  ExpenseDetail,
  Error,
  ExpenseUpdateInput
> {
  return useCatalogMutation((input: ExpenseUpdateInput) =>
    unwrap(window.spendfold.expenses.update(input))
  );
}

/** `expenses:delete`. */
export function useDeleteExpense(): UseMutationResult<
  null,
  Error,
  ExpenseIdInput
> {
  return useCatalogMutation((input: ExpenseIdInput) =>
    unwrap(window.spendfold.expenses.delete(input))
  );
}

/** `expenses:exportCsv`: main asks where to save. */
export function useExportExpenses(): UseMutationResult<
  ExportResult,
  Error,
  ExpenseExportInput
> {
  return useMutation({
    mutationFn: (input: ExpenseExportInput) =>
      unwrap(window.spendfold.expenses.exportCsv(input)),
  });
}

/** An attachment's bytes, for the preview (fetched when it opens). */
export function useAttachmentContent(
  id: number
): UseQueryResult<AttachmentContent> {
  return useQuery({
    queryKey: [...EXPENSES_QUERY_KEY, "attachment", id],
    queryFn: () => unwrap(window.spendfold.attachments.get({ id })),
    // Files never change: a new file is a new attachment.
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** `attachments:saveCopy`: main asks where to save. */
export function useSaveAttachmentCopy(): UseMutationResult<
  ExportResult,
  Error,
  AttachmentIdInput
> {
  return useMutation({
    mutationFn: (input: AttachmentIdInput) =>
      unwrap(window.spendfold.attachments.saveCopy(input)),
  });
}

/**
 * `print:expenses`: prints, or saves as PDF, the list as shown (every
 * page), without the expenses hidden from print (D30).
 */
export function usePrintExpenses(
  input: ExpenseExportInput,
  hiddenIds: ReadonlySet<number>
): UseMutationResult<PrintResult, Error, IPrintRequest> {
  return useMutation({
    mutationFn: (request: IPrintRequest) =>
      unwrap(
        window.spendfold.print.expenses({
          ...input,
          ...request,
          hiddenIds: [...hiddenIds],
        })
      ),
  });
}
