import { Separator, SidebarInset, SidebarProvider, SidebarTrigger } from "@alexa-medika/ui";
import {
  createFileRoute,
  Outlet,
  redirect,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { getSessionServerFn, sanitizeRedirect } from "@/lib/auth";

const ROUTE_TITLES: ReadonlyArray<{ prefix: string; title: string }> = [
  { prefix: "/dashboard", title: "Dashboard" },
  { prefix: "/component-library", title: "Component Library" },
  { prefix: "/users", title: "User Management" },
];

function getRouteTitle(pathname: string): string {
  const match = ROUTE_TITLES.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`),
  );
  return match?.title ?? "Alexa Medika";
}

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
  const router = useRouter();
  const { user } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const currentTitle = getRouteTitle(pathname);

  async function handleLogoutSuccess() {
    await router.navigate({ to: "/login" });
    await router.invalidate();
  }

  return (
    <SidebarProvider>
      <AppSidebar user={user} onLogoutSuccess={handleLogoutSuccess} />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <span className="text-sm font-medium text-muted-foreground">{currentTitle}</span>
        </header>
        <div className="flex-1 p-6">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
