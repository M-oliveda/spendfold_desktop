import { or, sql } from "drizzle-orm";

import type { SQL, SQLWrapper } from "drizzle-orm";

/**
 * Escapes `%`, `_` and the escape character itself, so search text matches
 * literally in a `LIKE … ESCAPE '\'` pattern.
 */
export function escapeLike(text: string): string {
  return text.replaceAll(/[\\%_]/gu, (match) => `\\${match}`);
}

/**
 * Matches rows where any of `columns` contains `text`. SQLite's `LIKE`
 * ignores case for ASCII letters only
 * (https://www.sqlite.org/lang_expr.html#like), which the owner accepted
 * for Phase 6. The text is a bound parameter, never part of the SQL.
 */
export function containsText(
  columns: readonly SQLWrapper[],
  text: string
): SQL | undefined {
  const pattern = `%${escapeLike(text)}%`;
  return or(
    ...columns.map((column) => sql`${column} LIKE ${pattern} ESCAPE '\\'`)
  );
}

/**
 * `"table"."column"`, always qualified. In a select without joins Drizzle
 * writes selected columns bare (`"id"`), which inside a correlated subquery
 * would bind to the subquery's own table; counts use this instead.
 */
export function qualified(table: SQLWrapper, column: { name: string }): SQL {
  return sql`${table}.${sql.identifier(column.name)}`;
}
