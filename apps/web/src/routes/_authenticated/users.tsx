import { createFileRoute } from "@tanstack/react-router";
import { ForbiddenView } from "@/components/forbidden-view";
import { UsersTableSection } from "@/components/users-table-section";

export const Route = createFileRoute("/_authenticated/users")({
  beforeLoad: ({ context }) => ({
    authorized: context.user.permissions.canManageUsers,
    currentUserId: context.user.id,
  }),
  component: UsersPage,
});

function UsersPage() {
  const { authorized, currentUserId } = Route.useRouteContext();
  if (!authorized) {
    return <ForbiddenView section="User Management" />;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">User Management</h1>
        <p className="text-sm text-muted-foreground">
          Review registered accounts, assigned offices, and module permissions.
        </p>
      </div>

      <UsersTableSection currentUserId={currentUserId} />
    </div>
  );
}
