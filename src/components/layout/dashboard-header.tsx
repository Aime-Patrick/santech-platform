"use client";

import * as React from "react";
import { Bell, ClipboardList, LogOut, PanelLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLogout } from "@/features/auth";
import { useMarkNotificationRead, useNotifications, type NotificationItem } from "@/features/notifications";

type SidebarActions = {
  togglePanel: () => void;
  openSearch: () => void;
};

type DashboardHeaderContextValue = {
  hasSecondaryPanel: boolean;
  registerSidebarActions: (
    actions: SidebarActions | null,
    hasSecondaryPanel: boolean,
  ) => void;
  togglePanel: () => void;
  openSearch: () => void;
};

const DashboardHeaderContext = React.createContext<DashboardHeaderContextValue | null>(null);

export function DashboardHeaderProvider({ children }: { children: React.ReactNode }) {
  const actionsRef = React.useRef<SidebarActions | null>(null);
  const [hasSecondaryPanel, setHasSecondaryPanel] = React.useState(false);

  const registerSidebarActions = React.useCallback(
    (actions: SidebarActions | null, hasPanel: boolean) => {
      actionsRef.current = actions;
      setHasSecondaryPanel(hasPanel);
    },
    [],
  );
  const togglePanel = React.useCallback(() => actionsRef.current?.togglePanel(), []);
  const openSearch = React.useCallback(() => actionsRef.current?.openSearch(), []);

  const value = React.useMemo(
    () => ({ hasSecondaryPanel, registerSidebarActions, togglePanel, openSearch }),
    [hasSecondaryPanel, registerSidebarActions, togglePanel, openSearch],
  );

  return (
    <DashboardHeaderContext.Provider value={value}>
      {children}
    </DashboardHeaderContext.Provider>
  );
}

export function useDashboardHeaderActions() {
  const context = React.useContext(DashboardHeaderContext);
  if (!context) {
    throw new Error("DashboardHeaderProvider is missing from the dashboard shell.");
  }
  return context;
}

export function DashboardHeader({ userName, roles, canReviewApplications }: { userName: string; roles: string[]; canReviewApplications: boolean }) {
  const router = useRouter();
  const { hasSecondaryPanel, togglePanel, openSearch } = useDashboardHeaderActions();
  const logoutMutation = useLogout();
  const notificationsQuery = useNotifications(canReviewApplications);
  const markNotificationRead = useMarkNotificationRead();
  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const firstName = userName.trim().split(/\s+/)[0] || "there";
  const initials = userName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((name) => name[0]?.toUpperCase())
    .join("") || "ST";

  const onLogout = () =>
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        router.replace("/login");
        router.refresh();
      },
    });

  const openNotification = async (notification: NotificationItem) => {
    if (notification.resourceType !== "APPLICATION" || !notification.resourceId) return;
    try {
      await markNotificationRead.mutateAsync(notification.id);
    } catch {
      // Opening the application should still work if marking it read fails.
    }
    router.push(`/dashboard/application-review?applicationId=${encodeURIComponent(notification.resourceId)}`);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border/80 bg-background px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        {hasSecondaryPanel ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Toggle navigation panel"
            title="Toggle navigation panel"
            onClick={togglePanel}
            className="size-9 shrink-0 text-muted-foreground"
          >
            <PanelLeft className="size-[18px]" strokeWidth={1.8} />
          </Button>
        ) : null}
        <p className="truncate text-base font-medium text-foreground sm:text-[17px]">
          Welcome back, <span className="font-semibold">{firstName}</span>
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open search"
          title="Search workspace"
          onClick={openSearch}
          className="size-9 text-muted-foreground"
        >
          <Search className="size-[18px]" strokeWidth={1.8} />
        </Button>

        {canReviewApplications ? (
          <DropdownMenu onOpenChange={(open) => { if (open) void notificationsQuery.refetch(); }}>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
                  title="Notifications"
                  className="relative size-9 text-muted-foreground"
                />
              }
            >
              <Bell className="size-[18px]" strokeWidth={1.8} />
              {unreadCount > 0 ? <span className="absolute right-1 top-1 size-2 rounded-full bg-primary" aria-hidden="true" /> : null}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="flex items-center justify-between gap-3 px-2 py-2">
                  <span>Notifications</span>
                  {unreadCount > 0 ? <span className="tabular-nums text-xs text-muted-foreground">{unreadCount} new</span> : null}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {notificationsQuery.isPending ? (
                  <div className="grid gap-2 p-2" role="status">
                    <span className="sr-only">Loading notifications</span>
                    <Skeleton className="h-12" />
                    <Skeleton className="h-12" />
                  </div>
                ) : notificationsQuery.isError ? (
                  <div className="grid gap-2 px-2 py-3">
                    <p role="alert" className="text-sm text-muted-foreground">Could not load notifications.</p>
                    <DropdownMenuItem onClick={() => void notificationsQuery.refetch()}>Retry</DropdownMenuItem>
                  </div>
                ) : notifications.length ? (
                  notifications.map((notification) => (
                    <DropdownMenuItem
                      key={notification.id}
                      onClick={() => void openNotification(notification)}
                      className="items-start whitespace-normal px-2 py-2.5"
                    >
                      <ClipboardList className="mt-0.5 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium">{notification.title}</span>
                          {!notification.readAt ? <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-label="Unread" /> : null}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{notification.message}</span>
                        <time className="mt-1 block text-xs text-muted-foreground" dateTime={notification.createdAt}>
                          {new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(notification.createdAt))}
                        </time>
                      </span>
                    </DropdownMenuItem>
                  ))
                ) : (
                  <div className="grid gap-2 px-2 py-3">
                    <p className="text-center text-sm text-muted-foreground">No new notifications.</p>
                    <DropdownMenuItem onClick={() => router.push("/dashboard/application-review")}>
                      View applications
                    </DropdownMenuItem>
                  </div>
                )}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                aria-label="Open account menu"
                className="ml-1 size-9 rounded-full p-0"
              />
            }
          >
            <Avatar size="sm" className="size-8 border border-border">
              <AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-2 py-2">
                <span className="block truncate text-sm font-medium text-foreground">
                  {userName}
                </span>
                <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                  {roles.join(" \u00b7 ") || "Member"}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onLogout} className="px-2 py-2">
                <LogOut aria-hidden="true" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
