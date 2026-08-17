"use client";

import * as React from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import { NavMain } from "@/components/layout/nav-main";
import { NavSecondary } from "@/components/layout/nav-secondary";
import { NavUser } from "@/components/layout/nav-user";
import { OrgSwitcher } from "@/components/layout/org-switcher";
import { primaryNavSections, secondaryNavItems } from "@/config/navigation";
import { useRequestMetrics } from "@/hooks/use-requests";
import {
  mapProductSidebarVariantToShadcn,
  mergeOrgUi,
  sidebarStyleInnerClassName,
  useOrgShellTweaks,
} from "@/lib/org-shell-ui";
import type { AuthUser } from "@/lib/api/schemas/auth";
import { cn } from "@/lib/utils";

type Props = {
  user: AuthUser;
  appName: string;
};

/**
 * App shell sidebar. Composition follows the canonical shadcn pattern:
 *
 *   SidebarProvider (in layout.tsx)
 *     └── Sidebar (here) ─────── SidebarInset (main content)
 *           ├── SidebarHeader  → org switcher
 *           ├── SidebarContent → primary + secondary nav
 *           ├── SidebarFooter  → user card
 *           └── SidebarRail    → resize/collapse handle
 */
export function AppSidebar({ user, appName }: Props) {
  const metrics = useRequestMetrics();
  const [supportUnread, setSupportUnread] = React.useState(0);
  const shellTweaks = useOrgShellTweaks();
  const navBadges = React.useMemo(() => {
    const n = metrics.data?.total_requests;
    if (n === undefined || n < 1) return undefined;
    return { "/requests": String(n) } as const;
  }, [metrics.data?.total_requests]);

  const { variant, style } = mergeOrgUi(user.organization?.ui, shellTweaks);
  const shadcnVariant = mapProductSidebarVariantToShadcn(variant);
  const secondaryNavBadges = React.useMemo(() => {
    if (supportUnread < 1) return undefined;
    return { "/settings/support-tickets": String(supportUnread) } as const;
  }, [supportUnread]);

  React.useEffect(() => {
    const fetchUnread = async () => {
      try {
        const response = await fetch("/api/support/tickets?per_page=200", {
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
    <Sidebar
      collapsible="icon"
      variant={shadcnVariant}
      className={cn(sidebarStyleInnerClassName(style))}
    >
      <SidebarHeader>
        <OrgSwitcher organization={user.organization} appName={appName} />
      </SidebarHeader>

      <SidebarContent>
        <NavMain
          sections={primaryNavSections}
          roles={user.roles}
          navBadges={navBadges}
        />
        <NavSecondary items={secondaryNavItems} navBadges={secondaryNavBadges} />
      </SidebarContent>

      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
