"use client";

import { Bell, CalendarDays, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AppBreadcrumbs } from "@/components/layout/app-breadcrumbs";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

type PlatformNotification = {
  id: string;
  action: string;
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  organization_name: string | null;
  created_at: string | null;
  href: string;
};

function formatWhen(timestamp: string | null): string {
  if (!timestamp) return "just now";
  const deltaMs = Date.now() - Date.parse(timestamp);
  if (!Number.isFinite(deltaMs) || deltaMs < 0) return "just now";
  const minutes = Math.floor(deltaMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedRange = (() => {
    const value = searchParams.get("range");
    if (value === "7d" || value === "30d" || value === "90d" || value === "365d") {
      return value;
    }
    return "30d";
  })();

  const onRangeChange = (range: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("range", range);
    router.replace(`${pathname}?${next.toString()}`);
  };

  const [items, setItems] = useState<PlatformNotification[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const response = await fetch("/api/platform/notifications", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        data?: { items?: PlatformNotification[] };
        error?: { message?: string } | null;
      };

      if (!response.ok || !payload?.data?.items) {
        setError(payload?.error?.message ?? "Unable to load notifications.");
        setItems([]);
        return;
      }

      setItems(payload.data.items);
      setError(null);
    } catch {
      setError("Unable to load notifications.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const boot = window.setTimeout(() => {
      void loadNotifications();
    }, 0);
    const timer = window.setInterval(() => {
      void loadNotifications();
    }, 30_000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(timer);
    };
  }, [loadNotifications]);

  const unreadCount = items.length;
  const bellLabel = useMemo(() => {
    if (unreadCount === 0) return "Notifications";
    return `Notifications (${unreadCount})`;
  }, [unreadCount]);

  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-white transition-[width,height] ease-linear">
      <div className="flex w-full items-center gap-2 px-4 lg:gap-3 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mx-1 h-4" />
        <AppBreadcrumbs />

        <div className="ml-auto hidden max-w-md flex-1 items-center sm:flex">
          <div className="relative w-full">
            <Search className="text-muted-foreground absolute left-2 top-2.5 size-4" />
            <Input
              className="pl-8"
              placeholder="Search tenants, documents, templates..."
            />
          </div>
        </div>
        <div className="ml-2 flex items-center gap-1">
          <label className="border-input bg-background hidden h-9 items-center gap-1 rounded-md border px-2 text-xs md:flex">
            <CalendarDays className="text-muted-foreground size-4" />
            <select
              aria-label="Date range filter"
              className="bg-transparent pr-1 outline-none"
              value={selectedRange}
              onChange={(event) => onRangeChange(event.target.value)}
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="365d">Last 12 months</option>
            </select>
          </label>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={bellLabel} className="relative">
                <Bell className="size-4" />
                {unreadCount > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-96 p-0">
              <PopoverHeader className="border-b px-3 py-2">
                <PopoverTitle className="text-sm">Notifications</PopoverTitle>
              </PopoverHeader>
              <div className="max-h-96 space-y-1 overflow-y-auto p-2">
                {loading ? (
                  <p className="text-muted-foreground px-2 py-2 text-xs">
                    Loading notifications...
                  </p>
                ) : error ? (
                  <p className="px-2 py-2 text-xs text-red-600">{error}</p>
                ) : items.length === 0 ? (
                  <p className="text-muted-foreground px-2 py-2 text-xs">
                    No escalations or request activity right now.
                  </p>
                ) : (
                  items.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="hover:bg-muted block rounded-md border border-transparent px-2 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium">{item.title}</p>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                            item.severity === "critical"
                              ? "bg-red-100 text-red-700"
                              : item.severity === "warning"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {item.severity}
                        </span>
                      </div>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {item.message}
                      </p>
                      <div className="text-muted-foreground mt-1 flex items-center justify-between text-[11px]">
                        <span>{item.organization_name ?? "Platform"}</span>
                        <span>{formatWhen(item.created_at)}</span>
                      </div>
                    </Link>
                  ))
                )}
              </div>
              <div className="border-t p-2">
                <Link
                  href="/audit"
                  className="text-brand-700 hover:text-brand-800 px-2 text-xs font-medium"
                >
                  View full audit log
                </Link>
              </div>
            </PopoverContent>
          </Popover>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
