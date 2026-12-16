import type { UserSummary } from "@alexa-medika/shared";
import {
  Alert,
  AlertDescription,
  Avatar,
  AvatarFallback,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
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
import { Activity, Blocks, EllipsisVertical, LayoutDashboard, LogOut, Users } from "lucide-react";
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
  const { setOpenMobile } = useSidebar();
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

      <SidebarFooter className="p-3">
        <div className="flex items-center gap-2.5">
          <Avatar size="default">
            <AvatarFallback>{getEmailInitials(user.email)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium leading-tight">{user.email}</p>
            <p className="truncate text-xs text-muted-foreground">
              {formatOfficesLabel(user.offices)}
            </p>
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="User menu"
                className="shrink-0"
              >
                <EllipsisVertical className="size-4" aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="end" className="w-48 p-2">
              <div className="flex flex-col gap-2">
                {logoutError ? (
                  <Alert variant="destructive" className="p-2">
                    <AlertDescription className="text-xs">{logoutError}</AlertDescription>
                  </Alert>
                ) : null}
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="w-full justify-start"
                  disabled={isLoggingOut}
                  onClick={handleLogout}
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  {isLoggingOut ? "Logging out..." : "Logout"}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
