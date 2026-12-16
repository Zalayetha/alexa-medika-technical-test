import type { UserSummary } from "@alexa-medika/shared";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@alexa-medika/ui";

interface DashboardPlaceholderProps {
  user: UserSummary;
}

const PERMISSION_ITEMS = [
  { key: "canViewCharts", label: "Charts" },
  { key: "canViewTable", label: "Table" },
  { key: "canViewComponentLibrary", label: "Component Library" },
  { key: "canManageUsers", label: "User Management" },
] as const;

export function DashboardPlaceholder({ user }: DashboardPlaceholderProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 p-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Session Profile</CardTitle>
          <CardDescription>
            Hydrated from PostgreSQL via server-side authentication.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <p className="text-sm font-medium">Assigned Offices</p>
            <div className="flex flex-wrap gap-2">
              {user.offices.length > 0 ? (
                user.offices.map((office) => (
                  <Badge key={office} variant="secondary">
                    {office}
                  </Badge>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">None</span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Permissions</p>
            <div className="flex flex-wrap gap-2">
              {PERMISSION_ITEMS.map(({ key, label }) => {
                const granted = user.permissions[key];
                return (
                  <Badge key={key} variant={granted ? "default" : "outline"}>
                    {label}: {granted ? "Allowed" : "Denied"}
                  </Badge>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
