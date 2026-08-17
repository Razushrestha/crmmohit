"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Info,
  Loader2,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useMarkAllNotificationsRead,
  useMarkMentionNotificationRead,
  useMentionNotifications,
} from "@/hooks/use-auth";
import type { MentionNotification } from "@/lib/api/schemas/auth";
import { cn } from "@/lib/utils";

function notificationIcon(kind: MentionNotification["ui_kind"]) {
  switch (kind) {
    case "success":
      return CheckCircle2;
    case "warning":
      return AlertTriangle;
    case "error":
      return XCircle;
    default:
      return Info;
  }
}

function iconColor(kind: MentionNotification["ui_kind"]) {
  switch (kind) {
    case "success":
      return "text-emerald-600 dark:text-emerald-400";
    case "warning":
      return "text-amber-600 dark:text-amber-400";
    case "error":
      return "text-red-600 dark:text-red-400";
    default:
      return "text-sky-600 dark:text-sky-400";
  }
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const markRead = useMarkMentionNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const { data, isLoading, refetch } = useMentionNotifications({
    unreadOnly: false,
    perPage: 10,
  });

  const items = data?.items ?? [];
  const unreadTotal = data?.meta.unread_total ?? 0;

  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      setOpen(next);
      if (next) void refetch();
    },
    [refetch],
  );

  const handleItemClick = React.useCallback(
    async (n: MentionNotification) => {
      const href = n.link_path?.trim();
      if (!href) return;
      try {
        await markRead.mutateAsync(n.id);
      } catch {
        // Still navigate even if marking read fails (offline / stale session).
      }
      router.push(href);
      setOpen(false);
    },
    [markRead, router],
  );

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={
            unreadTotal > 0
              ? `Notifications, ${unreadTotal} unread`
              : "Notifications"
          }
          className="text-muted-foreground hover:text-foreground relative"
        >
          <Bell className="h-4 w-4" aria-hidden />
          {unreadTotal > 0 ? (
            <span className="bg-destructive absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none text-white">
              {unreadTotal > 99 ? "99+" : unreadTotal}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="border-border bg-popover text-popover-foreground w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-lg border p-0 shadow-lg"
      >
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-medium">Notifications</p>
          {unreadTotal > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground h-7 px-2 text-xs"
              disabled={markAllRead.isPending}
              onClick={() => markAllRead.mutate()}
            >
              Mark all read
            </Button>
          ) : null}
        </div>

        <div className="max-h-[min(24rem,calc(100vh-8rem))] overflow-y-auto">
          {isLoading ? (
            <div className="text-muted-foreground flex items-center gap-2 px-3 py-8 text-sm">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Loading…
            </div>
          ) : items.length === 0 ? (
            <p className="text-muted-foreground px-3 py-10 text-center text-sm">
              No notifications yet
            </p>
          ) : (
            <ul className="divide-border divide-y">
              {items.map((n) => {
                const Icon = notificationIcon(n.ui_kind);
                const time =
                  n.created_at != null && n.created_at !== ""
                    ? formatDistanceToNow(new Date(n.created_at), {
                        addSuffix: true,
                      })
                    : "";
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      disabled={!n.link_path || markRead.isPending}
                      onClick={() => void handleItemClick(n)}
                      className={cn(
                        "hover:bg-muted/80 flex w-full gap-3 px-3 py-2.5 text-left transition-colors",
                        !n.read && "bg-muted/40",
                      )}
                    >
                      <Icon
                        className={cn(
                          "mt-0.5 size-4 shrink-0",
                          iconColor(n.ui_kind),
                        )}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-sm font-medium leading-snug">
                          {n.title}
                        </p>
                        {n.message ? (
                          <p className="text-muted-foreground line-clamp-2 text-xs leading-snug">
                            {n.message}
                          </p>
                        ) : null}
                        {time !== "" ? (
                          <p className="text-muted-foreground text-[11px]">
                            {time}
                          </p>
                        ) : null}
                      </div>
                      {!n.read ? (
                        <span className="bg-primary mt-1.5 size-2 shrink-0 rounded-full" />
                      ) : (
                        <span className="size-2 shrink-0" aria-hidden />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
