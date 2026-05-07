"use client";

import * as React from "react";

import { AppBreadcrumbs } from "@/components/layout/app-breadcrumbs";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

/**
 * Sticky top bar shown inside the `SidebarInset`. Hosts the sidebar
 * trigger, breadcrumbs, and auxiliary controls (theme, notifications
 * later). Industry-standard header height (h-16 on desktop) matches
 * shadcn's dashboard block.
 */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-white transition-[width,height] ease-linear">
      <div className="flex w-full items-center gap-2 px-4 lg:gap-3 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mx-1 h-4" />
        <AppBreadcrumbs />

        <div className="ml-auto flex items-center gap-0.5">
          <NotificationBell />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
