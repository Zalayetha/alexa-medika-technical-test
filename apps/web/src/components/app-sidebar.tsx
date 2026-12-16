import type { UserSummary } from "@alexa-medika/shared";
import {
  Alert,
  AlertDescription,
  Avatar,
  AvatarFallback,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from "@alexa-medika/ui";
import { Link, useRouterState } from "@tanstack/react-router";
import { Activity, Blocks, ChevronsUpDown, LayoutDashboard, LogOut, Users } from "lucide-react";
import { useRef, useState } from "react";
import { logoutSession } from "@/lib/auth-client";

interface AppSidebarProps {
  user: UserSummary;
  onLogoutSuccess: () => Promise<void>;
}

function getEmailInitials(email: string): string {
  const localPart = email.split("@")[0]?.trim() ?? "";
  const cleaned = localPart.replace(/[^a-zA-Z0-9]/g, "");
  if (cleaned.length >= 2) {
    return cleaned.slice(0, 2).toUpperCase();
  }
  return cleaned.toUpperCase() || "AM";
}

function formatOfficesLabel(offices: readonly string[]): string {
  if (offices.length === 0) {
    return "No office assigned";
  }
  return offices.map((office) => office.charAt(0).toUpperCase() + office.slice(1)).join(", ");
}

export function AppSidebar({ user, onLogoutSuccess }: AppSidebarProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { isMobile, setOpenMobile } = useSidebar();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const loggingOutRef = useRef(false);

  const navItems = [
    {
      title: "Dashboard",
      to: "/dashboard" as const,
      icon: LayoutDashboard,
      visible: true,
    },
    {
      title: "Component Library",
      to: "/component-library" as const,
      icon: Blocks,
      visible: user.permissions.canViewComponentLibrary,
    },
    {
      title: "User Management",
      to: "/users" as const,
      icon: Users,
      visible: user.permissions.canManageUsers,
    },
  ].filter((item) => item.visible);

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
    <Sidebar>
      <SidebarHeader className="px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Activity className="size-4" aria-hidden="true" />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold leading-tight">Alexa Medika</span>
            <span className="truncate text-xs text-muted-foreground">Sales Analytics</span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <nav aria-label="Main navigation">
              <SidebarMenu>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.to || pathname.startsWith(`${item.to}/`);
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
                        <Link to={item.to} onClick={() => setOpenMobile(false)}>
                          <Icon aria-hidden="true" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  aria-label="User menu"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarFallback className="rounded-lg">
                      {getEmailInitials(user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.email}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {formatOfficesLabel(user.offices)}
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" aria-hidden="true" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
                side={isMobile ? "bottom" : "right"}
                align="end"
                sideOffset={4}
              >
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarFallback className="rounded-lg">
                        {getEmailInitials(user.email)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">{user.email}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {formatOfficesLabel(user.offices)}
                      </span>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {logoutError ? (
                  <div className="px-1 pb-1">
                    <Alert variant="destructive" className="p-2">
                      <AlertDescription className="text-xs">{logoutError}</AlertDescription>
                    </Alert>
                  </div>
                ) : null}
                <DropdownMenuItem
                  variant="destructive"
                  disabled={isLoggingOut}
                  onSelect={(event) => {
                    event.preventDefault();
                    void handleLogout();
                  }}
                >
                  <LogOut aria-hidden="true" />
                  {isLoggingOut ? "Logging out..." : "Logout"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
