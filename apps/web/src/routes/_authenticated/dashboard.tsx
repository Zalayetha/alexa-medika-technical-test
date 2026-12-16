import { createFileRoute } from "@tanstack/react-router";
import { DashboardView } from "@/components/dashboard-view";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  const { user } = Route.useRouteContext();
  return <DashboardView user={user} />;
}
