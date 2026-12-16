import {
  type Column,
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type OnChangeFn,
  type PaginationState,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { cn } from "cn";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type * as React from "react";
import { Button } from "./button";
import { Skeleton } from "./skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./table";

export interface DataTableColumnMeta {
  headerClassName?: string;
  cellClassName?: string;
  skeletonClassName?: string;
}

interface DataTableColumnHeaderProps<TData, TValue> {
  column: Column<TData, TValue>;
  title: string;
  align?: "left" | "right";
  className?: string;
}

function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  align = "left",
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  if (!column.getCanSort()) {
    return <span className={className}>{title}</span>;
  }

  const sorted = column.getIsSorted();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-description="Sortable"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "h-8 gap-1 px-2 font-medium text-foreground",
        align === "right" ? "-mr-2 ml-auto flex-row-reverse" : "-ml-2",
        className,
      )}
    >
      <span>{title}</span>
      {sorted === "asc" ? (
        <ArrowUp className="size-3.5 shrink-0" aria-hidden="true" />
      ) : sorted === "desc" ? (
        <ArrowDown className="size-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
      )}
    </Button>
  );
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  ariaLabelledBy?: string;
  ariaLabel?: string;
  manualSorting?: boolean;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  manualPagination?: boolean;
  pageCount?: number;
  pagination?: PaginationState;
  onPaginationChange?: OnChangeFn<PaginationState>;
  isLoading?: boolean;
  skeletonRowCount?: number;
  emptyState?: React.ReactNode;
  tableClassName?: string;
  className?: string;
}

function DataTable<TData, TValue>({
  columns,
  data,
  ariaLabelledBy,
  ariaLabel,
  manualSorting = false,
  sorting,
  onSortingChange,
  manualPagination = false,
  pageCount,
  pagination,
  onPaginationChange,
  isLoading = false,
  skeletonRowCount = 5,
  emptyState,
  tableClassName,
  className,
}: DataTableProps<TData, TValue>) {
  // oxlint-disable-next-line react/incompatible-library
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: manualSorting ? undefined : getSortedRowModel(),
    getPaginationRowModel: manualPagination ? undefined : getPaginationRowModel(),
    manualSorting,
    manualPagination,
    pageCount,
    state: {
      ...(sorting !== undefined ? { sorting } : {}),
      ...(pagination !== undefined ? { pagination } : {}),
    },
    onSortingChange,
    onPaginationChange,
  });

  const visibleColumns = table.getVisibleLeafColumns();
  const rows = table.getRowModel().rows;
  const skeletonRows = Array.from({ length: skeletonRowCount }, (_, index) => index);

  return (
    <div
      role="region"
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      aria-busy={isLoading}
      tabIndex={0}
      className={cn(
        "overflow-x-auto rounded-md border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      <Table aria-labelledby={ariaLabelledBy} aria-label={ariaLabel} className={tableClassName}>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                const ariaSort =
                  sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined;
                const meta = header.column.columnDef.meta as DataTableColumnMeta | undefined;

                return (
                  <TableHead
                    key={header.id}
                    scope="col"
                    aria-sort={ariaSort}
                    className={meta?.headerClassName}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>

        <TableBody>
          {isLoading ? (
            skeletonRows.map((rowIndex) => (
              <TableRow key={`skeleton-row-${rowIndex}`}>
                {visibleColumns.map((column) => {
                  const meta = column.columnDef.meta as DataTableColumnMeta | undefined;
                  return (
                    <TableCell key={`${column.id}-${rowIndex}`} className={meta?.cellClassName}>
                      <Skeleton className={cn("h-4 w-24", meta?.skeletonClassName)} />
                    </TableCell>
                  );
                })}
              </TableRow>
            ))
          ) : rows.length > 0 ? (
            rows.map((row) => (
              <TableRow key={row.id} data-state={row.getIsSelected() && "selected"}>
                {row.getVisibleCells().map((cell) => {
                  const meta = cell.column.columnDef.meta as DataTableColumnMeta | undefined;
                  return (
                    <TableCell key={cell.id} className={meta?.cellClassName}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={visibleColumns.length} className="h-24 text-center">
                {emptyState ?? "No results."}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export { DataTable, DataTableColumnHeader };
