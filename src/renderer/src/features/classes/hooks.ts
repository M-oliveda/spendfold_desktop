import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";

import {
  CLASSES_QUERY_KEY,
  useCatalogMutation,
} from "@/features/families/hooks.ts";
import { unwrap } from "@/lib/ipc.ts";

import type {
  ClassCreateInput,
  ClassExportInput,
  ClassListQuery,
  ClassRow,
  ClassUpdateInput,
} from "@shared/schemas/class.ts";
import type { DeleteByIdInput } from "@shared/schemas/family.ts";
import type { ExportResult, IPage } from "@shared/schemas/paging.ts";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

/** One page of classes (`classes:list`); the last page stays while the next loads. */
export function useClasses(
  query: ClassListQuery
): UseQueryResult<IPage<ClassRow>> {
  return useQuery({
    queryKey: [...CLASSES_QUERY_KEY, "list", query],
    queryFn: () => unwrap(window.spendfold.classes.list(query)),
    placeholderData: keepPreviousData,
  });
}

/** `classes:create`. */
export function useCreateClass(): UseMutationResult<
  ClassRow,
  Error,
  ClassCreateInput
> {
  return useCatalogMutation((input: ClassCreateInput) =>
    unwrap(window.spendfold.classes.create(input))
  );
}

/** `classes:update`. */
export function useUpdateClass(): UseMutationResult<
  ClassRow,
  Error,
  ClassUpdateInput
> {
  return useCatalogMutation((input: ClassUpdateInput) =>
    unwrap(window.spendfold.classes.update(input))
  );
}

/** `classes:delete`. */
export function useDeleteClass(): UseMutationResult<
  null,
  Error,
  DeleteByIdInput
> {
  return useCatalogMutation((input: DeleteByIdInput) =>
    unwrap(window.spendfold.classes.delete(input))
  );
}

/** `classes:exportCsv`: main asks where to save. */
export function useExportClasses(): UseMutationResult<
  ExportResult,
  Error,
  ClassExportInput
> {
  return useMutation({
    mutationFn: (input: ClassExportInput) =>
      unwrap(window.spendfold.classes.exportCsv(input)),
  });
}
