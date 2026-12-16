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

const KPI_SKELETON_KEYS = ["revenue", "transactions", "units", "discount"] as const;
const CHART_SKELETON_KEYS = ["monthly", "category"] as const;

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

  if (!activeResult) {
    return (
      <section aria-label="Sales analytics loading" className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {KPI_SKELETON_KEYS.map((key) => (
            <Card key={key}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-28" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-8 w-36" />
                <Skeleton className="h-3 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {CHART_SKELETON_KEYS.map((key) => (
            <Card key={key}>
              <CardHeader>
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-4 w-60" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-[300px] w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    );
  }

  if (!activeResult.ok) {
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

  const { totals, byMonth, byCategory } = activeResult.data;
  const isEmpty = totals.transactions === 0 && byMonth.length === 0 && byCategory.length === 0;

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

  const monthlyData = byMonth.map((entry) => ({
    ...entry,
    monthLabel: formatMonthLabel(entry.month),
  }));

  const kpiCards = [
    {
      label: "Total Revenue",
      value: formatIdr(totals.revenue),
      description: "Net sales revenue",
      icon: Banknote,
    },
    {
      label: "Transactions",
      value: formatInteger(totals.transactions),
      description: "Completed sales orders",
      icon: Receipt,
    },
    {
      label: "Units Sold",
      value: formatInteger(totals.unitsSold),
      description: "Total items distributed",
      icon: Package,
    },
    {
      label: "Total Discount",
      value: formatIdr(totals.totalDiscount),
      description: "Promotional deductions",
      icon: Percent,
    },
  ] as const;

  return (
    <section aria-label="Sales analytics" className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="gap-2 py-5">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.label}
                </CardTitle>
                <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold tracking-tight tabular-nums">{card.value}</p>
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue by Category</CardTitle>
            <CardDescription>Sales revenue breakdown across product categories</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={categoryChartConfig} className="aspect-auto h-[300px] w-full">
              <BarChart
                accessibilityLayer
                data={byCategory}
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
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
