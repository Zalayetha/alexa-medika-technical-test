import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  AlertTitle,
  Area,
  AreaChart,
  Avatar,
  AvatarFallback,
  Badge,
  Bar,
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  CartesianGrid,
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  Checkbox,
  type ColumnDef,
  DataTable,
  DataTableColumnHeader,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Label,
  type PaginationState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
  type SortingState,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  XAxis,
  YAxis,
} from "@alexa-medika/ui";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

type CategoryId = "all" | "actions" | "forms" | "feedback" | "overlays" | "data";

const CATEGORIES: ReadonlyArray<{ id: CategoryId; label: string }> = [
  { id: "all", label: "All" },
  { id: "actions", label: "Actions" },
  { id: "forms", label: "Form Controls" },
  { id: "feedback", label: "Feedback & Status" },
  { id: "overlays", label: "Overlays & Menus" },
  { id: "data", label: "Data Display & Charts" },
];

interface SampleOrderRow {
  id: string;
  invoice: string;
  office: "Jakarta" | "Surabaya";
  product: string;
  amount: number;
  status: "Paid" | "Pending";
}

const SAMPLE_ORDERS: SampleOrderRow[] = [
  {
    id: "1",
    invoice: "INV-2026-001",
    office: "Jakarta",
    product: "Diagnostic Ultrasound Unit",
    amount: 48_500_000,
    status: "Paid",
  },
  {
    id: "2",
    invoice: "INV-2026-002",
    office: "Surabaya",
    product: "Patient Vital Monitor",
    amount: 19_200_000,
    status: "Paid",
  },
  {
    id: "3",
    invoice: "INV-2026-003",
    office: "Jakarta",
    product: "Infusion Pump Set",
    amount: 12_750_000,
    status: "Pending",
  },
  {
    id: "4",
    invoice: "INV-2026-004",
    office: "Surabaya",
    product: "Digital ECG Recorder",
    amount: 27_400_000,
    status: "Paid",
  },
  {
    id: "5",
    invoice: "INV-2026-005",
    office: "Jakarta",
    product: "Surgical LED Lamp",
    amount: 34_100_000,
    status: "Pending",
  },
];

const SAMPLE_CHART_DATA = [
  { month: "Jul", jakarta: 42, surabaya: 28, total: 70 },
  { month: "Aug", jakarta: 51, surabaya: 35, total: 86 },
  { month: "Sep", jakarta: 47, surabaya: 39, total: 86 },
  { month: "Oct", jakarta: 63, surabaya: 44, total: 107 },
  { month: "Nov", jakarta: 58, surabaya: 49, total: 107 },
  { month: "Dec", jakarta: 72, surabaya: 54, total: 126 },
];

const AREA_CHART_CONFIG = {
  total: { label: "Total Orders", color: "var(--chart-1)" },
} satisfies ChartConfig;

const BAR_CHART_CONFIG = {
  jakarta: { label: "Jakarta", color: "var(--chart-1)" },
  surabaya: { label: "Surabaya", color: "var(--chart-2)" },
} satisfies ChartConfig;

const IDR_FORMATTER = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const SAMPLE_TABLE_COLUMNS: ColumnDef<SampleOrderRow>[] = [
  {
    accessorKey: "invoice",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Invoice" />,
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.invoice}</span>,
  },
  {
    accessorKey: "office",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Office" />,
    cell: ({ row }) => <Badge variant="secondary">{row.original.office}</Badge>,
  },
  {
    accessorKey: "product",
    header: "Product",
  },
  {
    accessorKey: "amount",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Amount" align="right" />,
    meta: { headerClassName: "text-right", cellClassName: "text-right tabular-nums" },
    cell: ({ row }) => IDR_FORMATTER.format(row.original.amount),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge variant={row.original.status === "Paid" ? "default" : "outline"}>
        {row.original.status}
      </Badge>
    ),
  },
];

function ActionsSection() {
  const [isLoading, setIsLoading] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  function triggerLoading() {
    setIsLoading(true);
    timerRef.current = window.setTimeout(() => {
      setIsLoading(false);
      timerRef.current = null;
    }, 1000);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Actions & Buttons</CardTitle>
        <CardDescription>
          Button variants, sizes, destructive delete actions, and composed loading states.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Variants</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button">Default</Button>
            <Button type="button" variant="secondary">
              Secondary
            </Button>
            <Button type="button" variant="outline">
              Outline
            </Button>
            <Button type="button" variant="ghost">
              Ghost
            </Button>
            <Button type="button" variant="link">
              Link
            </Button>
            <Button type="button" variant="destructive">
              <Trash2 aria-hidden="true" />
              Delete
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Sizes & Icon Buttons</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="xs" variant="outline">
              Extra Small
            </Button>
            <Button type="button" size="sm" variant="outline">
              Small
            </Button>
            <Button type="button" size="default" variant="outline">
              Default
            </Button>
            <Button type="button" size="lg" variant="outline">
              Large
            </Button>
            <Button type="button" size="icon" variant="outline" aria-label="Edit item">
              <Pencil aria-hidden="true" />
            </Button>
            <Button type="button" size="sm">
              <Plus aria-hidden="true" />
              Add User
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">
            States (Composed Loading & Disabled)
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={triggerLoading} disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                "Click to Simulate Loading"
              )}
            </Button>
            <Button type="button" variant="destructive" disabled>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Deleting...
            </Button>
            <Button type="button" disabled>
              Disabled
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function FormControlsSection() {
  const [email, setEmail] = useState("manager@alexamedika.com");
  const [office, setOffice] = useState("jakarta");
  const [permissions, setPermissions] = useState({
    charts: true,
    table: true,
    components: false,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Form Controls</CardTitle>
        <CardDescription>
          Input, Label, Select, and Checkbox controls used in Login, Filters, and User Management.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="lib-email">Email Input</Label>
            <Input
              id="lib-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@alexamedika.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lib-invalid">Invalid Input</Label>
            <Input id="lib-invalid" aria-invalid="true" defaultValue="invalid-email" readOnly />
            <p className="text-xs text-destructive">Enter a valid email address.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lib-disabled">Disabled Input</Label>
            <Input id="lib-disabled" disabled defaultValue="superadmin@alexamedika.com" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="lib-office">Office Select</Label>
            <Select value={office} onValueChange={setOffice}>
              <SelectTrigger id="lib-office" className="w-full">
                <SelectValue placeholder="Select an office" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Offices</SelectItem>
                <SelectItem value="jakarta">Jakarta</SelectItem>
                <SelectItem value="surabaya">Surabaya</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Permission Checkboxes</Label>
            <div className="space-y-2 rounded-md border p-3">
              {(
                [
                  ["charts", "View Dashboard Charts"],
                  ["table", "View Dashboard Table"],
                  ["components", "View Component Library"],
                ] as const
              ).map(([key, label]) => (
                <Label key={key} className="flex items-center gap-2 font-normal">
                  <Checkbox
                    checked={permissions[key]}
                    onCheckedChange={(checked) => {
                      const next = Boolean(checked);
                      setPermissions((prev) => ({ ...prev, [key]: next }));
                    }}
                  />
                  <span>{label}</span>
                </Label>
              ))}
              <Label className="flex items-center gap-2 font-normal text-muted-foreground">
                <Checkbox checked disabled />
                <span>Manage Users (locked on self-edit)</span>
              </Label>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function FeedbackStatusSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Feedback & Status</CardTitle>
        <CardDescription>
          Badge, Avatar, Separator, Alert, and Skeleton loading placeholders.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Badges</p>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>Default</Badge>
              <Badge variant="secondary">Jakarta</Badge>
              <Badge variant="outline">Pending</Badge>
              <Badge variant="destructive">Revoked</Badge>
            </div>
          </div>

          <Separator orientation="vertical" className="hidden h-10 sm:block" />

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Avatar</p>
            <div className="flex items-center gap-2">
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg">SA</AvatarFallback>
              </Avatar>
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg">JK</AvatarFallback>
              </Avatar>
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg">SB</AvatarFallback>
              </Avatar>
            </div>
          </div>
        </div>

        <Separator />

        <div className="grid gap-3 md:grid-cols-2">
          <Alert>
            <Info className="size-4" aria-hidden="true" />
            <AlertTitle>Row-Level Security Active</AlertTitle>
            <AlertDescription>
              Sales records are automatically scoped to your assigned offices.
            </AlertDescription>
          </Alert>
          <Alert variant="destructive">
            <AlertCircle className="size-4" aria-hidden="true" />
            <AlertTitle>Unable to load data</AlertTitle>
            <AlertDescription>
              Your session expired or the server returned an error.
            </AlertDescription>
          </Alert>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Skeleton Placeholders</p>
          <div className="flex items-center gap-3 rounded-md border p-3">
            <Skeleton className="size-10 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-32" />
            </div>
            <Skeleton className="h-8 w-20" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function OverlaysMenusSection() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Overlays & Menus</CardTitle>
        <CardDescription>
          Interactive Dialog, AlertDialog, Sheet, DropdownMenu, and Tooltip primitives.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="outline">
              Open Dialog
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Office Assignment</DialogTitle>
              <DialogDescription>
                Interactive ShadCN Dialog used for Create and Edit User forms.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-2">
              <Label htmlFor="lib-dialog-email">Email</Label>
              <Input id="lib-dialog-email" defaultValue="user2@alexamedika.com" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={() => setDialogOpen(false)}>
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button type="button" variant="destructive">
              <Trash2 aria-hidden="true" />
              Delete Confirmation
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete user?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently removes <strong>user4@alexamedika.com</strong> and revokes access.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button type="button" variant="outline">
              Open Sheet
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Filter Drawer</SheetTitle>
              <SheetDescription>
                Slide-over Sheet primitive also used for mobile Sidebar navigation.
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-3 p-4 text-sm text-muted-foreground">
              <p>Use Sheet for secondary contextual drawers or mobile navigation.</p>
            </div>
            <SheetFooter>
              <Button type="button" onClick={() => setSheetOpen(false)}>
                Done
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline">
              <MoreHorizontal aria-hidden="true" />
              Dropdown Menu
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>Row Actions</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Pencil aria-hidden="true" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive">
              <Trash2 aria-hidden="true" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" variant="secondary">
              Hover Tooltip
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">You cannot delete your own account</TooltipContent>
        </Tooltip>
      </CardContent>
    </Card>
  );
}

function DataDisplaySection() {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 3 });
  const pageCount = Math.ceil(SAMPLE_ORDERS.length / pagination.pageSize);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Card & Charts</CardTitle>
          <CardDescription>
            Surface Card containers and Recharts AreaChart and BarChart inside ChartContainer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Card className="max-w-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
                Monthly Revenue Summary
              </CardTitle>
              <CardDescription>Jakarta & Surabaya combined</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">Rp 141.950.000</p>
            </CardContent>
            <CardFooter className="text-xs text-muted-foreground">
              Sample KPI summary card
            </CardFooter>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Area Chart (Trend)</p>
              <ChartContainer config={AREA_CHART_CONFIG} className="h-[220px] w-full">
                <AreaChart data={SAMPLE_CHART_DATA} accessibilityLayer>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis tickLine={false} axisLine={false} width={32} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="var(--color-total)"
                    fill="var(--color-total)"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ChartContainer>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Bar Chart (Office Comparison)
              </p>
              <ChartContainer config={BAR_CHART_CONFIG} className="h-[220px] w-full">
                <BarChart data={SAMPLE_CHART_DATA} accessibilityLayer>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis tickLine={false} axisLine={false} width={32} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="jakarta" fill="var(--color-jakarta)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="surabaya" fill="var(--color-surabaya)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Data Table</CardTitle>
          <CardDescription>
            TanStack Table wrapper with sortable column headers and pagination controls.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <DataTable
            columns={SAMPLE_TABLE_COLUMNS}
            data={SAMPLE_ORDERS}
            sorting={sorting}
            onSortingChange={setSorting}
            pagination={pagination}
            onPaginationChange={setPagination}
            ariaLabel="Sample medical orders table"
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Page {pagination.pageIndex + 1} of {pageCount} ({SAMPLE_ORDERS.length} sample rows)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pagination.pageIndex === 0}
                onClick={() =>
                  setPagination((prev) => ({
                    ...prev,
                    pageIndex: Math.max(0, prev.pageIndex - 1),
                  }))
                }
              >
                Previous
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pagination.pageIndex + 1 >= pageCount}
                onClick={() =>
                  setPagination((prev) => ({
                    ...prev,
                    pageIndex: Math.min(pageCount - 1, prev.pageIndex + 1),
                  }))
                }
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

export function ComponentLibraryView() {
  const [activeCategory, setActiveCategory] = useState<CategoryId>("all");

  const show = (id: Exclude<CategoryId, "all">) =>
    activeCategory === "all" || activeCategory === id;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Component Library</h1>
        <p className="text-sm text-muted-foreground">
          Shared ShadCN UI primitives from <code className="text-xs">@alexa-medika/ui</code> used
          across Alexa Medika Dashboard.
        </p>
      </div>

      <div
        role="group"
        aria-label="Filter component categories"
        className="flex flex-wrap items-center gap-2"
      >
        {CATEGORIES.map((category) => {
          const isActive = activeCategory === category.id;
          return (
            <Button
              key={category.id}
              type="button"
              size="sm"
              variant={isActive ? "default" : "outline"}
              aria-pressed={isActive}
              onClick={() => setActiveCategory(category.id)}
            >
              {category.label}
            </Button>
          );
        })}
      </div>

      <div className="space-y-6">
        {show("actions") && <ActionsSection />}
        {show("forms") && <FormControlsSection />}
        {show("feedback") && <FeedbackStatusSection />}
        {show("overlays") && <OverlaysMenusSection />}
        {show("data") && <DataDisplaySection />}
      </div>
    </div>
  );
}
