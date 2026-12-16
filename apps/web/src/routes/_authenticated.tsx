import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getSessionServerFn, sanitizeRedirect } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ location }) => {
    const user = await getSessionServerFn();
    if (!user) {
      throw redirect({
        to: "/login",
        search: { redirect: sanitizeRedirect(location.href) },
      });
    }
    return { user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return <Outlet />;
}
