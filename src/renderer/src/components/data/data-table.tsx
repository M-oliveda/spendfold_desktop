import {
  FlexRender,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { useMemo } from "react";

import { Button } from "@/components/ui/button.tsx";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import { cn } from "@/lib/utils.ts";

import type { SortDirection } from "@shared/schemas/paging.ts";
import type { ColumnDef, RowData } from "@tanstack/react-table";
import type { ReactNode } from "react";

/** Sorting is the only TanStack Table feature lists use; SQL sorts. */
const FEATURES = tableFeatures({ rowSortingFeature });

/**
 * Wraps free text (a name or a description) in a table cell instead of
 * widening its column: cells keep to one line by default, so an
 * 80-character name pushed the other columns out of view. Goes on a block
 * inside the cell, because browsers ignore `max-width` on the cell itself.
 */
export const WRAP_CELL_CLASS = "max-w-xs whitespace-normal wrap-break-word";

/** One column of a {@link DataTable}. */
export interface IDataColumn<Row, Sort extends string> {
  readonly id: string;
  /** The column's name; also the accessible name of its sort button. */
  readonly header: string;
  /** Shown to screen readers only (an actions column). */
  readonly hideHeader?: boolean;
  /** Set when the list can sort by this column. */
  readonly sortKey?: Sort;
  /** Numbers align to the end. */
  readonly numeric?: boolean;
  /** Free text that wraps instead of widening the column. */
  readonly wrap?: boolean;
  readonly cell: (row: Row) => ReactNode;
}

/** Props of {@link DataTable}. */
export interface IDataTableProps<Row extends RowData, Sort extends string> {
  /** Names the table for screen readers. */
  readonly caption: string;
  readonly columns: readonly IDataColumn<Row, Sort>[];
  /** One page of rows, already sorted by the database. */
  readonly rows: readonly Row[];
  readonly getRowId: (row: Row) => string;
  readonly sort: Sort;
  readonly direction: SortDirection;
  readonly onSortChange: (sort: Sort, direction: SortDirection) => void;
}

function SortIcon({
  direction,
}: {
  readonly direction: SortDirection | undefined;
}): React.JSX.Element {
  if (direction === "asc") {
    return <ArrowUpIcon aria-hidden="true" />;
  }
  if (direction === "desc") {
    return <ArrowDownIcon aria-hidden="true" />;
  }
  return (
    <ChevronsUpDownIcon
      aria-hidden="true"
      className="opacity-50"
    />
  );
}

function HeaderCell<Row, Sort extends string>({
  column,
  sort,
  direction,
  onSortChange,
}: {
  readonly column: IDataColumn<Row, Sort>;
  readonly sort: Sort;
  readonly direction: SortDirection;
  readonly onSortChange: (sort: Sort, direction: SortDirection) => void;
}): React.JSX.Element {
  const { sortKey } = column;
  const className = cn(column.numeric === true && "text-right");
  if (sortKey === undefined) {
    return (
      <TableHead className={className}>
        <span className={cn(column.hideHeader === true && "sr-only")}>
          {column.header}
        </span>
      </TableHead>
    );
  }
  const current = sortKey === sort ? direction : undefined;
  return (
    <TableHead
      className={className}
      aria-sort={
        current === undefined
          ? undefined
          : current === "asc"
            ? "ascending"
            : "descending"
      }
    >
      <Button
        variant="ghost"
        size="sm"
        className="-mx-2"
        onClick={() => {
          onSortChange(sortKey, current === "asc" ? "desc" : "asc");
        }}
      >
        {column.header}
        <SortIcon direction={current} />
      </Button>
    </TableHead>
  );
}

/**
 * A list table on TanStack Table (D19) with sorting and paging done in SQL
 * (`manualSorting`; MASTERPLAN 4.3): TanStack builds the rows and cells,
 * and the sorting state it holds is the list's. Sortable headers are
 * buttons and the sorted one carries `aria-sort` (MASTERPLAN 4.13);
 * choosing the sorted column again reverses it.
 */
export function DataTable<Row extends RowData, Sort extends string>({
  caption,
  columns,
  rows,
  getRowId,
  sort,
  direction,
  onSortChange,
}: IDataTableProps<Row, Sort>): React.JSX.Element {
  const columnDefs = useMemo(
    (): ColumnDef<typeof FEATURES, Row>[] =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        cell: (context) => column.cell(context.row.original),
        enableSorting: column.sortKey !== undefined,
      })),
    [columns]
  );
  const table = useTable({
    features: FEATURES,
    columns: columnDefs,
    data: useMemo(() => [...rows], [rows]),
    getRowId: (row) => getRowId(row),
    manualSorting: true,
    state: {
      sorting: columns
        .filter((column) => column.sortKey === sort)
        .map((column) => ({ id: column.id, desc: direction === "desc" })),
    },
  });
  const numericIds = new Set(
    columns.filter((column) => column.numeric === true).map(({ id }) => id)
  );
  const wrapIds = new Set(
    columns.filter((column) => column.wrap === true).map(({ id }) => id)
  );

  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <HeaderCell
              key={column.id}
              column={column}
              sort={sort}
              direction={direction}
              onSortChange={onSortChange}
            />
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id}>
            {row.getAllCells().map((cell) => (
              <TableCell
                key={cell.id}
                className={cn(
                  numericIds.has(cell.column.id) && "text-right tabular-nums"
                )}
              >
                {wrapIds.has(cell.column.id) ? (
                  <div className={WRAP_CELL_CLASS}>
                    <FlexRender cell={cell} />
                  </div>
                ) : (
                  <FlexRender cell={cell} />
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
