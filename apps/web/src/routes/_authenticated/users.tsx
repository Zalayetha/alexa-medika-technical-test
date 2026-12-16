import { createFileRoute } from "@tanstack/react-router";
import { ComingSoonView } from "@/components/coming-soon-view";
import { ForbiddenView } from "@/components/forbidden-view";

export const Route = createFileRoute("/_authenticated/users")({
  beforeLoad: ({ context }) => ({
    authorized: context.user.permissions.canManageUsers,
  }),
  component: UsersPage,
});

function UsersPage() {
  const { authorized } = Route.useRouteContext();
  if (!authorized) {
    return <ForbiddenView section="User Management" />;
  }

  return (
    <ComingSoonView
      title="User Management"
      description="Manage user accounts, role permissions, and office access."
    />
  );
}
