import type { Office, SalesSortBy, SortOrder } from "@alexa-medika/shared";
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
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@alexa-medika/ui";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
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

const SKELETON_ROWS = Array.from({ length: PAGE_SIZE }, (_, index) => `skeleton-row-${index}`);

const COLUMN_LABELS: Record<SalesSortBy, string> = {
  productName: "Product",
  category: "Category",
  quantity: "Qty",
  unitPrice: "Unit Price",
  discount: "Discount",
  total: "Total",
  soldAt: "Sold At",
};

interface SortableHeaderProps {
  field: SalesSortBy;
  activeSortBy: SalesSortBy;
  activeSortOrder: SortOrder;
  align?: "left" | "right";
  onSort: (field: SalesSortBy) => void;
}

function SortableHeader({
  field,
  activeSortBy,
  activeSortOrder,
  align = "left",
  onSort,
}: SortableHeaderProps) {
  const isActive = activeSortBy === field;
  const ariaSort = isActive ? (activeSortOrder === "asc" ? "ascending" : "descending") : undefined;

  return (
    <TableHead
      scope="col"
      aria-sort={ariaSort}
      className={align === "right" ? "text-right" : undefined}
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-description="Sortable"
        onClick={() => onSort(field)}
        className={`h-8 gap-1 px-2 font-medium text-foreground ${
          align === "right" ? "-mr-2 ml-auto flex-row-reverse" : "-ml-2"
        }`}
      >
        <span>{COLUMN_LABELS[field]}</span>
        {isActive ? (
          activeSortOrder === "asc" ? (
            <ArrowUp className="size-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowDown className="size-3.5 shrink-0" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
        )}
      </Button>
    </TableHead>
  );
}

export function DashboardSalesTableSection({ office }: DashboardSalesTableSectionProps) {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SalesSortBy>("soldAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [prevOffice, setPrevOffice] = useState(office);
  const [attempt, setAttempt] = useState(0);
  const [sortAnnouncement, setSortAnnouncement] = useState("");

  if (prevOffice !== office) {
    setPrevOffice(office);
    setPage(1);
  }

  useEffect(() => {
    const nextSearch = searchInput.trim();
    if (nextSearch === debouncedSearch) {
      return;
    }

    const timer = window.setTimeout(() => {
      setDebouncedSearch(nextSearch);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput, debouncedSearch]);

  const requestKey = `${office ?? "all"}:${debouncedSearch}:${category}:${sortBy}:${sortOrder}:${page}:${attempt}`;
  const [requestState, setRequestState] = useState<RequestState | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSales() {
      const result = await fetchSalesList(
        {
          page,
          pageSize: PAGE_SIZE,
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
  }, [office, debouncedSearch, category, sortBy, sortOrder, page, requestKey]);

  const isLoading = requestState?.requestKey !== requestKey;
  const activeResult = isLoading ? null : requestState.result;
  const data = activeResult?.ok ? activeResult.data : null;
  const hasActiveFilters = searchInput.trim().length > 0 || category !== "all";

  function handleSort(field: SalesSortBy) {
    const nextOrder: SortOrder = sortBy === field && sortOrder === "asc" ? "desc" : "asc";
    setSortBy(field);
    setSortOrder(nextOrder);
    setPage(1);
    setSortAnnouncement(
      `Sorted by ${COLUMN_LABELS[field]}, ${nextOrder === "asc" ? "ascending" : "descending"}`,
    );
  }

  function handleCategoryChange(value: string) {
    setCategory(value);
    setPage(1);
  }

  function handleClearFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setCategory("all");
    setPage(1);
  }

  const totalItems = data?.pagination.totalItems ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;
  const rangeStart = totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, totalItems);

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
          <div
            role="region"
            aria-labelledby="sales-table-heading"
            aria-busy={isLoading}
            tabIndex={0}
            className="overflow-x-auto rounded-md border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Table aria-labelledby="sales-table-heading" className="min-w-[780px]">
              <TableHeader>
                <TableRow>
                  <SortableHeader
                    field="productName"
                    activeSortBy={sortBy}
                    activeSortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="category"
                    activeSortBy={sortBy}
                    activeSortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <TableHead scope="col">Office</TableHead>
                  <SortableHeader
                    field="quantity"
                    activeSortBy={sortBy}
                    activeSortOrder={sortOrder}
                    align="right"
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="unitPrice"
                    activeSortBy={sortBy}
                    activeSortOrder={sortOrder}
                    align="right"
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="discount"
                    activeSortBy={sortBy}
                    activeSortOrder={sortOrder}
                    align="right"
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="total"
                    activeSortBy={sortBy}
                    activeSortOrder={sortOrder}
                    align="right"
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="soldAt"
                    activeSortBy={sortBy}
                    activeSortOrder={sortOrder}
                    align="right"
                    onSort={handleSort}
                  />
                </TableRow>
              </TableHeader>

              <TableBody>
                {isLoading ? (
                  SKELETON_ROWS.map((rowKey) => (
                    <TableRow key={rowKey}>
                      <TableCell>
                        <Skeleton className="h-4 w-44" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-24 rounded-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Skeleton className="ml-auto h-4 w-10" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Skeleton className="ml-auto h-4 w-20" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Skeleton className="ml-auto h-4 w-20" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Skeleton className="ml-auto h-4 w-24" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Skeleton className="ml-auto h-4 w-24" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : data && data.data.length > 0 ? (
                  data.data.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.productName}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{item.category}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{formatOfficeLabel(item.officeCode)}</Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatInteger(item.quantity)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatIdr(item.unitPrice)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatIdr(item.discount)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatIdr(item.total)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {formatDate(item.soldAt)}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="py-12 text-center">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                          <TableProperties className="size-5" />
                        </div>
                        <p className="text-sm font-medium text-foreground">
                          No sales records found
                        </p>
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
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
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
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft className="size-4" />
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || totalPages === 0 || page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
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
