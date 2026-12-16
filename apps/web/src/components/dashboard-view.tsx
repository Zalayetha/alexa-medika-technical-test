import { officeSchema, type Office, type UserSummary } from "@alexa-medika/shared";
import {
  Badge,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@alexa-medika/ui";
import { Building2, LayoutDashboard } from "lucide-react";
import { useState } from "react";
import { DashboardChartsSection } from "@/components/dashboard-charts-section";
import { DashboardSalesTableSection } from "@/components/dashboard-sales-table-section";
import { formatOfficeLabel } from "@/lib/format";

interface DashboardViewProps {
  user: UserSummary;
}

type OfficeFilterValue = "all" | Office;

export function DashboardView({ user }: DashboardViewProps) {
  const [officeFilter, setOfficeFilter] = useState<OfficeFilterValue>("all");

  const hasCharts = user.permissions.canViewCharts;
  const hasTable = user.permissions.canViewTable;
  const hasAnyWidget = hasCharts || hasTable;
  const hasMultipleOffices = user.offices.length > 1;
  const activeOffice = hasMultipleOffices && officeFilter !== "all" ? officeFilter : undefined;

  function handleOfficeChange(value: string) {
    if (value === "all") {
      setOfficeFilter("all");
      return;
    }
    const parsed = officeSchema.safeParse(value);
    if (parsed.success) {
      setOfficeFilter(parsed.data);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="size-4" aria-hidden="true" />
              Office scope:
            </span>
            {user.offices.map((office) => (
              <Badge key={office} variant="secondary">
                {formatOfficeLabel(office)}
              </Badge>
            ))}
          </div>
        </div>

        {hasMultipleOffices && hasAnyWidget ? (
          <div className="flex items-center gap-2">
            <Select value={officeFilter} onValueChange={handleOfficeChange}>
              <SelectTrigger aria-label="Filter by office" className="w-[180px]">
                <SelectValue placeholder="All Offices" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Offices</SelectItem>
                {user.offices.map((office) => (
                  <SelectItem key={office} value={office}>
                    {formatOfficeLabel(office)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>

      {hasCharts ? <DashboardChartsSection office={activeOffice} /> : null}

      {hasTable ? <DashboardSalesTableSection office={activeOffice} /> : null}

      {!hasAnyWidget ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <LayoutDashboard className="size-6" />
            </div>
            <h2 className="text-base font-semibold">No dashboard widgets assigned</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Your account does not currently have access to sales charts or the sales data table.
              Contact an administrator if you need dashboard permissions.
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
