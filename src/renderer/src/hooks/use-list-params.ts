import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

import type { z } from "@shared/zod.ts";

/** A list query's values as they sit in the address. */
type ListValues = Readonly<Record<string, string | number | undefined>>;

/** The list query and a way to change it. */
export interface IListParams<Query> {
  readonly query: Query;
  /**
   * Changes part of the query. Any change but the page goes back to page 1,
   * and a new search replaces the history entry instead of adding one.
   */
  readonly update: (
    patch: Readonly<Record<string, string | number | undefined>>
  ) => void;
}

/**
 * Keeps a list's search, filters, sort and page in the address
 * (`#/families?search=…&page=2`), validated by the list's own query schema,
 * so Back and Forward restore them. Anything invalid falls back to the
 * schema's defaults.
 */
export function useListParams<Query extends ListValues>(
  schema: z.ZodType<Query>,
  numericKeys: readonly string[]
): IListParams<Query> {
  const [params, setParams] = useSearchParams();
  const defaults = useMemo(() => schema.parse({}), [schema]);

  const query = useMemo((): Query => {
    const raw: Record<string, string | number> = {};
    for (const [key, value] of params) {
      raw[key] = numericKeys.includes(key) ? Number(value) : value;
    }
    const parsed = schema.safeParse(raw);
    return parsed.success ? parsed.data : defaults;
  }, [params, schema, numericKeys, defaults]);

  const update = useCallback(
    (patch: Readonly<Record<string, string | number | undefined>>): void => {
      const next: Record<string, string | number | undefined> = {
        ...query,
        page: undefined,
        ...patch,
      };
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(next)) {
        if (value !== undefined && value !== "" && value !== defaults[key]) {
          search.set(key, String(value));
        }
      }
      setParams(search, { replace: "search" in patch });
    },
    [query, defaults, setParams]
  );

  return { query, update };
}
