import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { unwrap } from "@/lib/ipc.ts";

import type {
  DeleteByIdInput,
  FamilyCreateInput,
  FamilyExportInput,
  FamilyListQuery,
  FamilyOption,
  FamilyRow,
  FamilyUpdateInput,
} from "@shared/schemas/family.ts";
import type { ExportResult, IPage } from "@shared/schemas/paging.ts";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

/** The query keys of the families channels. */
export const FAMILIES_QUERY_KEY = ["families"] as const;

/** The query keys of the classes channels (they show family names). */
export const CLASSES_QUERY_KEY = ["classes"] as const;

/** The query keys of the expenses channels (they show both names). */
export const EXPENSES_QUERY_KEY = ["expenses"] as const;

/** One page of families (`families:list`); the last page stays while the next loads. */
export function useFamilies(
  query: FamilyListQuery
): UseQueryResult<IPage<FamilyRow>> {
  return useQuery({
    queryKey: [...FAMILIES_QUERY_KEY, "list", query],
    queryFn: () => unwrap(window.spendfold.families.list(query)),
    placeholderData: keepPreviousData,
  });
}

/** Every family's id and name (`families:options`), for selects. */
export function useFamilyOptions(): UseQueryResult<FamilyOption[]> {
  return useQuery({
    queryKey: [...FAMILIES_QUERY_KEY, "options"],
    queryFn: () => unwrap(window.spendfold.families.options()),
  });
}

/**
 * A catalog or expense mutation. Families, classes and expenses show each
 * other's names and counts, so a change refreshes all three.
 */
export function useCatalogMutation<TInput, TOutput>(
  call: (input: TInput) => Promise<TOutput>
): UseMutationResult<TOutput, Error, TInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: FAMILIES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: CLASSES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: EXPENSES_QUERY_KEY });
    },
  });
}

/** `families:create`. */
export function useCreateFamily(): UseMutationResult<
  FamilyRow,
  Error,
  FamilyCreateInput
> {
  return useCatalogMutation((input: FamilyCreateInput) =>
    unwrap(window.spendfold.families.create(input))
  );
}

/** `families:update`. */
export function useUpdateFamily(): UseMutationResult<
  FamilyRow,
  Error,
  FamilyUpdateInput
> {
  return useCatalogMutation((input: FamilyUpdateInput) =>
    unwrap(window.spendfold.families.update(input))
  );
}

/** `families:delete`. */
export function useDeleteFamily(): UseMutationResult<
  null,
  Error,
  DeleteByIdInput
> {
  return useCatalogMutation((input: DeleteByIdInput) =>
    unwrap(window.spendfold.families.delete(input))
  );
}

/** `families:exportCsv`: main asks where to save. */
export function useExportFamilies(): UseMutationResult<
  ExportResult,
  Error,
  FamilyExportInput
> {
  return useMutation({
    mutationFn: (input: FamilyExportInput) =>
      unwrap(window.spendfold.families.exportCsv(input)),
  });
}
