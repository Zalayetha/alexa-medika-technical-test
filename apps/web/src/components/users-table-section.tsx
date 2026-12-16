import {
  OFFICES,
  officeSchema,
  type Office,
  type Permissions,
  type UserSummary,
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
  type DataTableColumnMeta,
  Input,
  type PaginationState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@alexa-medika/ui";
import { useNavigate, useRouter } from "@tanstack/react-router";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DeleteUserDialog } from "@/components/delete-user-dialog";
import { UserFormDialog } from "@/components/user-form-dialog";
import { formatInteger, formatOfficeLabel } from "@/lib/format";
import { fetchUsers, type UsersListResult } from "@/lib/users-client";

interface UsersTableSectionProps {
  currentUserId: string;
}

interface RequestState {
  requestKey: string;
  result: UsersListResult;
}

interface FormDialogState {
  open: boolean;
  mode: "create" | "edit";
  user: UserSummary | null;
}

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
const SEARCH_DEBOUNCE_MS = 300;

const PERMISSION_BADGES: ReadonlyArray<{ key: keyof Permissions; label: string }> = [
  { key: "canViewCharts", label: "Charts" },
  { key: "canViewTable", label: "Table" },
  { key: "canViewComponentLibrary", label: "Components" },
  { key: "canManageUsers", label: "Users" },
];

function createUserColumns(
  currentUserId: string,
  onEdit: (user: UserSummary) => void,
  onDelete: (user: UserSummary) => void,
): ColumnDef<UserSummary>[] {
  return [
    {
      accessorKey: "email",
      enableSorting: false,
      header: "Email",
      cell: ({ row }) => {
        const isCurrentUser = row.original.id === currentUserId;
        return (
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">{row.original.email}</span>
            {isCurrentUser ? <Badge variant="secondary">You</Badge> : null}
          </div>
        );
      },
      meta: {
        skeletonClassName: "w-52",
      } satisfies DataTableColumnMeta,
    },
    {
      id: "offices",
      enableSorting: false,
      header: "Offices",
      cell: ({ row }) => {
        const assignedOffices = row.original.offices;
        if (assignedOffices.length === 0) {
          return <span className="text-sm text-muted-foreground">None</span>;
        }
        return (
          <div className="flex flex-wrap gap-1.5">
            {assignedOffices.map((office) => (
              <Badge key={office} variant="secondary">
                {formatOfficeLabel(office)}
              </Badge>
            ))}
          </div>
        );
      },
      meta: {
        skeletonClassName: "h-5 w-28 rounded-full",
      } satisfies DataTableColumnMeta,
    },
    {
      id: "permissions",
      enableSorting: false,
      header: "Permissions",
      cell: ({ row }) => {
        const activePermissions = PERMISSION_BADGES.filter(
          (item) => row.original.permissions[item.key],
        );
        if (activePermissions.length === 0) {
          return <span className="text-sm text-muted-foreground">None</span>;
        }
        return (
          <div className="flex flex-wrap gap-1.5">
            {activePermissions.map((item) => (
              <Badge key={item.key} variant="outline">
                {item.label}
              </Badge>
            ))}
          </div>
        );
      },
      meta: {
        skeletonClassName: "h-5 w-44 rounded-full",
      } satisfies DataTableColumnMeta,
    },
    {
      id: "actions",
      enableSorting: false,
      header: "Action",
      cell: ({ row }) => {
        const target = row.original;
        const isCurrentUser = target.id === currentUserId;

        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Edit ${target.email}`}
              onClick={() => onEdit(target)}
            >
              <Pencil className="size-3.5" />
              Edit
            </Button>

            {isCurrentUser ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={0} className="inline-flex">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled
                      aria-label={`Delete ${target.email}`}
                      className="pointer-events-none"
                    >
                      <Trash2 className="size-3.5" />
                      Delete
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom">You cannot delete your own account</TooltipContent>
              </Tooltip>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Delete ${target.email}`}
                onClick={() => onDelete(target)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
                Delete
              </Button>
            )}
          </div>
        );
      },
      meta: {
        headerClassName: "text-right",
        cellClassName: "text-right",
        skeletonClassName: "ml-auto h-8 w-36",
      } satisfies DataTableColumnMeta,
    },
  ];
}

export function UsersTableSection({ currentUserId }: UsersTableSectionProps) {
  const navigate = useNavigate();
  const router = useRouter();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [officeFilter, setOfficeFilter] = useState<"all" | Office>("all");
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: DEFAULT_PAGE_SIZE,
  });
  const [attempt, setAttempt] = useState(0);
  const [formDialog, setFormDialog] = useState<FormDialogState>({
    open: false,
    mode: "create",
    user: null,
  });
  const [deletingUser, setDeletingUser] = useState<UserSummary | null>(null);

  const handleOpenCreate = useCallback(() => {
    setFormDialog({ open: true, mode: "create", user: null });
  }, []);

  const handleOpenEdit = useCallback((user: UserSummary) => {
    setFormDialog({ open: true, mode: "edit", user });
  }, []);

  const handleOpenDelete = useCallback((user: UserSummary) => {
    setDeletingUser(user);
  }, []);

  const handleUnauthorized = useCallback(() => {
    void navigate({ to: "/login", replace: true });
  }, [navigate]);

  const columns = useMemo(
    () => createUserColumns(currentUserId, handleOpenEdit, handleOpenDelete),
    [currentUserId, handleOpenEdit, handleOpenDelete],
  );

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

  const page = pagination.pageIndex + 1;
  const officeParam = officeFilter === "all" ? undefined : officeFilter;
  const requestKey = `${officeFilter}:${debouncedSearch}:${page}:${pagination.pageSize}:${attempt}`;
  const [requestState, setRequestState] = useState<RequestState | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      const result = await fetchUsers(
        {
          page,
          pageSize: pagination.pageSize,
          search: debouncedSearch || undefined,
          office: officeParam,
        },
        controller.signal,
      );

      if (controller.signal.aborted || (!result.ok && result.aborted)) {
        return;
      }

      if (!result.ok && result.status === 401) {
        handleUnauthorized();
        return;
      }

      setRequestState({ requestKey, result });
    }

    void loadUsers();

    return () => {
      controller.abort();
    };
  }, [debouncedSearch, officeParam, page, pagination.pageSize, requestKey, handleUnauthorized]);

  const isLoading = requestState?.requestKey !== requestKey;
  const activeResult = isLoading ? null : requestState.result;
  const data = activeResult?.ok ? activeResult.data : null;
  const hasActiveFilters = searchInput.trim().length > 0 || officeFilter !== "all";

  function handleOfficeChange(value: string) {
    if (value === "all") {
      setOfficeFilter("all");
    } else {
      const parsed = officeSchema.safeParse(value);
      if (parsed.success) {
        setOfficeFilter(parsed.data);
      }
    }
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  function handlePageSizeChange(value: string) {
    const nextSize = Number(value);
    if (Number.isInteger(nextSize) && nextSize > 0) {
      setPagination({ pageIndex: 0, pageSize: nextSize });
    }
  }

  function handleClearFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setOfficeFilter("all");
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  function handleFormSuccess(savedUser: UserSummary) {
    setFormDialog((current) => ({ ...current, open: false }));
    setAttempt((count) => count + 1);
    if (savedUser.id === currentUserId) {
      void router.invalidate();
    }
  }

  function handleDeleteSuccess() {
    setDeletingUser(null);
    const currentRowCount = data?.data.length ?? 0;
    if (currentRowCount <= 1 && pagination.pageIndex > 0) {
      setPagination((current) => ({
        ...current,
        pageIndex: Math.max(0, current.pageIndex - 1),
      }));
    } else {
      setAttempt((count) => count + 1);
    }
  }

  const totalItems = data?.pagination.totalItems ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;
  const rangeStart = totalItems === 0 ? 0 : (page - 1) * pagination.pageSize + 1;
  const rangeEnd = Math.min(page * pagination.pageSize, totalItems);

  const emptyState = (
    <div className="flex flex-col items-center justify-center gap-2 py-8">
      <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Users className="size-5" />
      </div>
      <p className="text-sm font-medium text-foreground">No users found</p>
      <p className="max-w-sm text-xs text-muted-foreground">
        {hasActiveFilters
          ? "Try adjusting your email search or office filter."
          : "No user accounts are registered yet."}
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
    <>
      <Card>
        <CardHeader className="gap-4">
          <div className="space-y-1">
            <h2 id="users-table-heading" className="text-base leading-none font-semibold">
              Users
            </h2>
            <CardDescription>
              Registered dashboard accounts, office assignments, and menu permissions
            </CardDescription>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-[240px]">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search by email..."
                  aria-label="Search users"
                  className="pl-8"
                />
              </div>

              <Select value={officeFilter} onValueChange={handleOfficeChange}>
                <SelectTrigger aria-label="Filter by office" className="w-full sm:w-[155px]">
                  <SelectValue placeholder="All Offices" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Offices</SelectItem>
                  {OFFICES.map((office) => (
                    <SelectItem key={office} value={office}>
                      {formatOfficeLabel(office)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button type="button" onClick={handleOpenCreate} className="w-full sm:w-auto">
              <Plus className="size-4" />
              Add User
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {activeResult && !activeResult.ok ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertTitle>Unable to load users</AlertTitle>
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
              columns={columns}
              data={data?.data ?? []}
              ariaLabelledBy="users-table-heading"
              manualPagination
              pageCount={totalPages}
              pagination={pagination}
              onPaginationChange={setPagination}
              isLoading={isLoading}
              skeletonRowCount={Math.min(pagination.pageSize, 5)}
              emptyState={emptyState}
              tableClassName="min-w-[740px]"
            />
          )}
        </CardContent>

        {!activeResult || activeResult.ok ? (
          <CardFooter className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground tabular-nums">
              {isLoading ? (
                <Skeleton className="inline-block h-4 w-40 align-middle" />
              ) : totalItems === 0 ? (
                "Showing 0 users"
              ) : (
                `Showing ${formatInteger(rangeStart)}–${formatInteger(rangeEnd)} of ${formatInteger(totalItems)} users`
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Rows per page</span>
                <Select value={String(pagination.pageSize)} onValueChange={handlePageSizeChange}>
                  <SelectTrigger aria-label="Rows per page" className="h-8 w-[72px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <SelectItem key={size} value={String(size)}>
                        {size}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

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

      <UserFormDialog
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((current) => ({ ...current, open }))}
        mode={formDialog.mode}
        user={formDialog.user}
        currentUserId={currentUserId}
        onSuccess={handleFormSuccess}
        onUnauthorized={handleUnauthorized}
      />

      <DeleteUserDialog
        user={deletingUser}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingUser(null);
          }
        }}
        onSuccess={handleDeleteSuccess}
        onUnauthorized={handleUnauthorized}
      />
    </>
  );
}
