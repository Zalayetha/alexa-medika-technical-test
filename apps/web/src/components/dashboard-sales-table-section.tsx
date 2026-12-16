import {
  salesSortBySchema,
  type Office,
  type SalesItem,
  type SalesSortBy,
  type SortOrder,
} from "@alexa-medika/shared";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  type ColumnDef,
  DataTable,
  DataTableColumnHeader,
  type DataTableColumnMeta,
  Input,
  type PaginationState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  type SortingState,
} from "@alexa-medika/ui";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  TableProperties,
} from "lucide-react";
import { useEffect, useState } from "react";
import { formatDate, formatIdr, formatInteger, formatOfficeLabel } from "@/lib/format";
import { fetchSalesList, type SalesListResult } from "@/lib/sales-client";

interface DashboardSalesTableSectionProps {
  office?: Office;
}

interface RequestState {
  requestKey: string;
  result: SalesListResult;
}

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const SALES_CATEGORIES = ["Consumables", "Diagnostics", "Equipment", "Pharmaceuticals"] as const;

const COLUMN_LABELS: Record<SalesSortBy, string> = {
  productName: "Product",
  category: "Category",
  quantity: "Qty",
  unitPrice: "Unit Price",
  discount: "Discount",
  total: "Total",
  soldAt: "Sold At",
};

const salesColumns: ColumnDef<SalesItem>[] = [
  {
    accessorKey: "productName",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Product" />,
    cell: ({ row }) => <span className="font-medium">{row.original.productName}</span>,
    meta: {
      skeletonClassName: "w-44",
    } satisfies DataTableColumnMeta,
  },
  {
    accessorKey: "category",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Category" />,
    cell: ({ row }) => <Badge variant="outline">{row.original.category}</Badge>,
    meta: {
      skeletonClassName: "h-5 w-24 rounded-full",
    } satisfies DataTableColumnMeta,
  },
  {
    accessorKey: "officeCode",
    enableSorting: false,
    header: "Office",
    cell: ({ row }) => (
      <Badge variant="secondary">{formatOfficeLabel(row.original.officeCode)}</Badge>
    ),
    meta: {
      skeletonClassName: "h-5 w-16 rounded-full",
    } satisfies DataTableColumnMeta,
  },
  {
    accessorKey: "quantity",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Qty" align="right" />,
    cell: ({ row }) => formatInteger(row.original.quantity),
    meta: {
      headerClassName: "text-right",
      cellClassName: "text-right tabular-nums",
      skeletonClassName: "ml-auto w-10",
    } satisfies DataTableColumnMeta,
  },
  {
    accessorKey: "unitPrice",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Unit Price" align="right" />
    ),
    cell: ({ row }) => formatIdr(row.original.unitPrice),
    meta: {
      headerClassName: "text-right",
      cellClassName: "text-right tabular-nums",
      skeletonClassName: "ml-auto w-20",
    } satisfies DataTableColumnMeta,
  },
  {
    accessorKey: "discount",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Discount" align="right" />
    ),
    cell: ({ row }) => formatIdr(row.original.discount),
    meta: {
      headerClassName: "text-right",
      cellClassName: "text-right tabular-nums",
      skeletonClassName: "ml-auto w-20",
    } satisfies DataTableColumnMeta,
  },
  {
    accessorKey: "total",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Total" align="right" />,
    cell: ({ row }) => <span className="font-medium">{formatIdr(row.original.total)}</span>,
    meta: {
      headerClassName: "text-right",
      cellClassName: "text-right tabular-nums",
      skeletonClassName: "ml-auto w-24",
    } satisfies DataTableColumnMeta,
  },
  {
    accessorKey: "soldAt",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Sold At" align="right" />,
    cell: ({ row }) => formatDate(row.original.soldAt),
    meta: {
      headerClassName: "text-right",
      cellClassName: "text-right text-muted-foreground tabular-nums",
      skeletonClassName: "ml-auto w-24",
    } satisfies DataTableColumnMeta,
  },
];

export function DashboardSalesTableSection({ office }: DashboardSalesTableSectionProps) {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [sorting, setSorting] = useState<SortingState>([{ id: "soldAt", desc: true }]);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });
  const [prevOffice, setPrevOffice] = useState(office);
  const [attempt, setAttempt] = useState(0);
  const [sortAnnouncement, setSortAnnouncement] = useState("");

  if (prevOffice !== office) {
    setPrevOffice(office);
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  useEffect(() => {
    const nextSearch = searchInput.trim();
    if (nextSearch === debouncedSearch) {
      return;
    }

    const timer = window.setTimeout(() => {
      setDebouncedSearch(nextSearch);
      setPagination((current) => ({ ...current, pageIndex: 0 }));
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput, debouncedSearch]);

  const activeSort = sorting[0];
  const parsedSortBy = salesSortBySchema.safeParse(activeSort?.id);
  const sortBy: SalesSortBy = parsedSortBy.success ? parsedSortBy.data : "soldAt";
  const sortOrder: SortOrder = activeSort?.desc ? "desc" : "asc";
  const page = pagination.pageIndex + 1;

  const requestKey = `${office ?? "all"}:${debouncedSearch}:${category}:${sortBy}:${sortOrder}:${page}:${attempt}`;
  const [requestState, setRequestState] = useState<RequestState | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSales() {
      const result = await fetchSalesList(
        {
          page,
          pageSize: pagination.pageSize,
          search: debouncedSearch || undefined,
          office,
          category: category === "all" ? undefined : category,
          sortBy,
          sortOrder,
        },
        controller.signal,
      );

      if (controller.signal.aborted || (!result.ok && result.aborted)) {
        return;
      }

      setRequestState({ requestKey, result });
    }

    void loadSales();

    return () => {
      controller.abort();
    };
  }, [office, debouncedSearch, category, sortBy, sortOrder, page, pagination.pageSize, requestKey]);

  const isLoading = requestState?.requestKey !== requestKey;
  const activeResult = isLoading ? null : requestState.result;
  const data = activeResult?.ok ? activeResult.data : null;
  const hasActiveFilters = searchInput.trim().length > 0 || category !== "all";

  function handleSortingChange(updater: SortingState | ((prev: SortingState) => SortingState)) {
    const nextSorting = typeof updater === "function" ? updater(sorting) : updater;
    const nextPrimary = nextSorting[0];
    setSorting(nextSorting);
    setPagination((current) => ({ ...current, pageIndex: 0 }));

    if (nextPrimary) {
      const parsedField = salesSortBySchema.safeParse(nextPrimary.id);
      if (parsedField.success) {
        setSortAnnouncement(
          `Sorted by ${COLUMN_LABELS[parsedField.data]}, ${nextPrimary.desc ? "descending" : "ascending"}`,
        );
      }
    }
  }

  function handleCategoryChange(value: string) {
    setCategory(value);
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  function handleClearFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setCategory("all");
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  const totalItems = data?.pagination.totalItems ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;
  const rangeStart = totalItems === 0 ? 0 : (page - 1) * pagination.pageSize + 1;
  const rangeEnd = Math.min(page * pagination.pageSize, totalItems);

  const emptyState = (
    <div className="flex flex-col items-center justify-center gap-2 py-8">
      <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <TableProperties className="size-5" />
      </div>
      <p className="text-sm font-medium text-foreground">No sales records found</p>
      <p className="max-w-sm text-xs text-muted-foreground">
        {hasActiveFilters
          ? "Try adjusting your search query or category filter."
          : "No sales transactions are available for the selected office scope."}
      </p>
      {hasActiveFilters ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleClearFilters}
          className="mt-1"
        >
          Clear filters
        </Button>
      ) : null}
    </div>
  );

  return (
    <Card>
      <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 id="sales-table-heading" className="text-base leading-none font-semibold">
            Sales Transactions
          </h2>
          <CardDescription>
            Itemized sales records with server-side search, sorting, and pagination
          </CardDescription>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-[260px]">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search products or categories..."
              aria-label="Search sales"
              className="pl-8"
            />
          </div>

          <Select value={category} onValueChange={handleCategoryChange}>
            <SelectTrigger aria-label="Filter by category" className="w-full sm:w-[175px]">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {SALES_CATEGORIES.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent>
        <p role="status" className="sr-only">
          {sortAnnouncement}
        </p>

        {activeResult && !activeResult.ok ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertTitle>Unable to load sales transactions</AlertTitle>
            <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span>{activeResult.message}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAttempt((count) => count + 1)}
                className="w-fit"
              >
                <RefreshCw className="size-4" />
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <DataTable
            columns={salesColumns}
            data={data?.data ?? []}
            ariaLabelledBy="sales-table-heading"
            manualSorting
            sorting={sorting}
            onSortingChange={handleSortingChange}
            manualPagination
            pageCount={totalPages}
            pagination={pagination}
            onPaginationChange={setPagination}
            isLoading={isLoading}
            skeletonRowCount={pagination.pageSize}
            emptyState={emptyState}
            tableClassName="min-w-[780px]"
          />
        )}
      </CardContent>

      {!activeResult || activeResult.ok ? (
        <CardFooter className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground tabular-nums">
            {isLoading ? (
              <Skeleton className="inline-block h-4 w-44 align-middle" />
            ) : totalItems === 0 ? (
              "Showing 0 records"
            ) : (
              `Showing ${formatInteger(rangeStart)}–${formatInteger(rangeEnd)} of ${formatInteger(totalItems)} records`
            )}
          </p>

          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground tabular-nums">
              {isLoading ? (
                <Skeleton className="inline-block h-4 w-24 align-middle" />
              ) : (
                `Page ${formatInteger(totalPages === 0 ? 0 : page)} of ${formatInteger(totalPages)}`
              )}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || page <= 1}
                onClick={() =>
                  setPagination((current) => ({
                    ...current,
                    pageIndex: Math.max(0, current.pageIndex - 1),
                  }))
                }
              >
                <ChevronLeft className="size-4" />
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || totalPages === 0 || page >= totalPages}
                onClick={() =>
                  setPagination((current) => ({
                    ...current,
                    pageIndex: current.pageIndex + 1,
                  }))
                }
              >
                Next
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </CardFooter>
      ) : null}
    </Card>
  );
}
