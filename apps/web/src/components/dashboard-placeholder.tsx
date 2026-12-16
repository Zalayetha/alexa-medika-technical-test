import type { UserSummary } from "@alexa-medika/shared";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@alexa-medika/ui";
import { useRef, useState } from "react";
import { logoutSession } from "@/lib/auth-client";

interface DashboardPlaceholderProps {
  user: UserSummary;
  onLogoutSuccess: () => Promise<void>;
}

const PERMISSION_ITEMS = [
  { key: "canViewCharts", label: "Charts" },
  { key: "canViewTable", label: "Table" },
  { key: "canViewComponentLibrary", label: "Component Library" },
  { key: "canManageUsers", label: "User Management" },
] as const;

export function DashboardPlaceholder({ user, onLogoutSuccess }: DashboardPlaceholderProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const loggingOutRef = useRef(false);

  async function handleLogout() {
    if (loggingOutRef.current) {
      return;
    }

    setLogoutError(null);
    loggingOutRef.current = true;
    setIsLoggingOut(true);

    try {
      const result = await logoutSession();
      if (!result.ok) {
        setLogoutError(result.message);
        return;
      }

      await onLogoutSuccess();
    } finally {
      loggingOutRef.current = false;
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
        </div>
        <Button type="button" variant="outline" disabled={isLoggingOut} onClick={handleLogout}>
          {isLoggingOut ? "Logging out..." : "Logout"}
        </Button>
      </header>

      {logoutError ? (
        <Alert variant="destructive">
          <AlertDescription>{logoutError}</AlertDescription>
        </Alert>
      ) : null}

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
