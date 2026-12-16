import { createFileRoute, useRouter } from "@tanstack/react-router";
import { DashboardPlaceholder } from "@/components/dashboard-placeholder";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  const router = useRouter();
  const { user } = Route.useRouteContext();

  async function handleLogoutSuccess() {
    await router.navigate({ to: "/login" });
    await router.invalidate();
  }

  return <DashboardPlaceholder user={user} onLogoutSuccess={handleLogoutSuccess} />;
}
