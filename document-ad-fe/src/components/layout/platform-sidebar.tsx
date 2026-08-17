"use client";

import * as React from "react";
import { NavMain } from "@/components/layout/nav-main";
import { NavSecondary } from "@/components/layout/nav-secondary";
import { PlatformBrand } from "@/components/layout/platform-brand";
import { PlatformNavUser } from "@/components/layout/platform-nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import { primaryNavSections, secondaryNavItems } from "@/config/navigation";
import type { AuthUser } from "@/lib/api/schemas/auth";

type Props = {
  user: AuthUser;
  appName: string;
  tenantAppUrl?: string;
};

export function PlatformSidebar({ user, appName, tenantAppUrl }: Props) {
  const [supportUnread, setSupportUnread] = React.useState(0);

  React.useEffect(() => {
    const fetchUnread = async () => {
      try {
        const response = await fetch("/api/platform/support/tickets?per_page=200", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          data?: { items?: Array<{ has_unread_messages?: boolean }> };
        };
        if (!response.ok) return;
        const count = (payload.data?.items ?? []).filter((t) => Boolean(t.has_unread_messages)).length;
        setSupportUnread(count);
      } catch {
        // silent fallback for sidebar badge fetch
      }
    };

    const boot = window.setTimeout(() => {
      void fetchUnread();
    }, 0);
    const timer = window.setInterval(() => {
      void fetchUnread();
    }, 15_000);

    return () => {
      window.clearTimeout(boot);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <PlatformBrand appName={appName} tenantAppUrl={tenantAppUrl} />
      </SidebarHeader>

      <SidebarContent>
        <NavMain
          sections={primaryNavSections}
          user={user}
          navBadges={
            supportUnread >= 1
              ? ({ "/support-console": String(supportUnread) } as const)
              : undefined
          }
        />
        <NavSecondary items={secondaryNavItems} />
      </SidebarContent>

      <SidebarFooter>
        <PlatformNavUser user={user} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
