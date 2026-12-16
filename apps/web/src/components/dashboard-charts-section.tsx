import type { Office } from "@alexa-medika/shared";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Area,
  AreaChart,
  Bar,
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CartesianGrid,
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  Skeleton,
  XAxis,
  YAxis,
} from "@alexa-medika/ui";
import {
  AlertCircle,
  Banknote,
  BarChart3,
  Package,
  Percent,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { formatCompactIdr, formatIdr, formatInteger, formatMonthLabel } from "@/lib/format";
import { fetchSalesSummary, type SalesSummaryResult } from "@/lib/sales-client";

interface DashboardChartsSectionProps {
  office?: Office;
}

interface RequestState {
  requestKey: string;
  result: SalesSummaryResult;
}

const monthlyChartConfig = {
  revenue: {
    label: "Revenue",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

const categoryChartConfig = {
  revenue: {
    label: "Revenue",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

const KPI_META = [
  {
    key: "revenue",
    label: "Total Revenue",
    description: "Net sales revenue",
    icon: Banknote,
  },
  {
    key: "transactions",
    label: "Transactions",
    description: "Completed sales orders",
    icon: Receipt,
  },
  {
    key: "unitsSold",
    label: "Units Sold",
    description: "Total items distributed",
    icon: Package,
  },
  {
    key: "totalDiscount",
    label: "Total Discount",
    description: "Promotional deductions",
    icon: Percent,
  },
] as const;

function formatRevenueTooltip(value: number | string | ReadonlyArray<number | string> | undefined) {
  const numericValue = Array.isArray(value) ? Number(value[0] ?? 0) : Number(value ?? 0);
  return (
    <div className="flex flex-1 items-center justify-between gap-4">
      <span className="text-muted-foreground">Revenue</span>
      <span className="font-mono font-medium text-foreground tabular-nums">
        {formatIdr(numericValue)}
      </span>
    </div>
  );
}

export function DashboardChartsSection({ office }: DashboardChartsSectionProps) {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${office ?? "all"}:${attempt}`;
  const [requestState, setRequestState] = useState<RequestState | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSummary() {
      const result = await fetchSalesSummary(office ? { office } : {}, controller.signal);

      if (controller.signal.aborted || (!result.ok && result.aborted)) {
        return;
      }

      setRequestState({ requestKey, result });
    }

    void loadSummary();

    return () => {
      controller.abort();
    };
  }, [office, requestKey]);

  const activeResult =
    requestState && requestState.requestKey === requestKey ? requestState.result : null;
  const isLoading = !activeResult;

  if (activeResult && !activeResult.ok) {
    return (
      <section aria-label="Sales analytics error">
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Unable to load sales analytics</AlertTitle>
          <AlertDescription className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{activeResult.message}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={() => setAttempt((count) => count + 1)}
            >
              <RefreshCw className="size-3.5" />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </section>
    );
  }

  const data = activeResult?.ok ? activeResult.data : null;
  const isEmpty =
    data !== null &&
    data.totals.transactions === 0 &&
    data.byMonth.length === 0 &&
    data.byCategory.length === 0;

  if (isEmpty) {
    return (
      <section aria-label="Sales analytics empty">
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <BarChart3 className="size-6" />
            </div>
            <h2 className="text-base font-semibold">No sales data available</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              There are no sales records matching the selected office scope yet.
            </p>
          </CardContent>
        </Card>
      </section>
    );
  }

  const monthlyData =
    data?.byMonth.map((entry) => ({
      ...entry,
      monthLabel: formatMonthLabel(entry.month),
    })) ?? [];

  const kpiValues: Record<(typeof KPI_META)[number]["key"], string> | null = data
    ? {
        revenue: formatIdr(data.totals.revenue),
        transactions: formatInteger(data.totals.transactions),
        unitsSold: formatInteger(data.totals.unitsSold),
        totalDiscount: formatIdr(data.totals.totalDiscount),
      }
    : null;

  return (
    <section aria-label="Sales analytics" aria-busy={isLoading} className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPI_META.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.key} className="gap-2 py-5">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.label}
                </CardTitle>
                <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                {kpiValues ? (
                  <p className="text-2xl font-bold tracking-tight tabular-nums">
                    {kpiValues[card.key]}
                  </p>
                ) : (
                  <Skeleton className="h-8 w-36" />
                )}
                <p className="mt-1 text-xs text-muted-foreground">{card.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly Revenue Trend</CardTitle>
            <CardDescription>Net sales revenue aggregated by month</CardDescription>
          </CardHeader>
          <CardContent>
            {data ? (
              <ChartContainer config={monthlyChartConfig} className="aspect-auto h-[300px] w-full">
                <AreaChart
                  accessibilityLayer
                  data={monthlyData}
                  margin={{ top: 8, right: 12, left: 8, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="monthLabel" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    width={76}
                    tickFormatter={(value: number) => formatCompactIdr(value)}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent formatter={formatRevenueTooltip} />}
                  />
                  <Area
                    dataKey="revenue"
                    type="monotone"
                    fill="var(--color-revenue)"
                    fillOpacity={0.2}
                    stroke="var(--color-revenue)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ChartContainer>
            ) : (
              <Skeleton className="h-[300px] w-full rounded-md" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue by Category</CardTitle>
            <CardDescription>Sales revenue breakdown across product categories</CardDescription>
          </CardHeader>
          <CardContent>
            {data ? (
              <ChartContainer config={categoryChartConfig} className="aspect-auto h-[300px] w-full">
                <BarChart
                  accessibilityLayer
                  data={data.byCategory}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
                >
                  <CartesianGrid horizontal={false} />
                  <XAxis
                    type="number"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tickFormatter={(value: number) => formatCompactIdr(value)}
                  />
                  <YAxis
                    dataKey="category"
                    type="category"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    width={124}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent formatter={formatRevenueTooltip} />}
                  />
                  <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ChartContainer>
            ) : (
              <Skeleton className="h-[300px] w-full rounded-md" />
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
