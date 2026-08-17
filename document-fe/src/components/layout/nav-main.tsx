"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { filterSection, type NavSection } from "@/config/navigation";
import { cn } from "@/lib/utils";

type Props = {
  sections: readonly NavSection[];
  roles: readonly string[];
  /**
   * Optional count badges by route href (e.g. open request total on /requests).
   */
  navBadges?: Readonly<Record<string, string>>;
};

/**
 * Primary sidebar navigation grouped into sections. Each item is
 * role-gated and hides entirely when the active user has no matching
 * role — we never render disabled "phantom" items that leak capability
 * information.
 */
export function NavMain({ sections, roles, navBadges }: Props) {
  const pathname = usePathname();

  const visibleSections = sections
    .map((s) => filterSection(s, roles))
    .filter((s) => s.items.length > 0);

  return (
    <>
      {visibleSections.map((section) => (
        <SidebarGroup key={section.label}>
          <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
          <SidebarMenu>
            {section.items.map((item) => {
              const Icon = item.icon;
              // "Settings" (/settings) is only the org hub: don't stay active on
              // /settings/notifications or other account routes.
              const isAccountSettingsItem =
                item.href === "/settings/notifications";
              const isSettingsHubItem = item.href === "/settings";
              const isActive = isSettingsHubItem
                ? pathname === "/settings" ||
                  (pathname.startsWith("/settings/") &&
                    !pathname.startsWith("/settings/profile") &&
                    !pathname.startsWith("/settings/notifications") &&
                    !pathname.startsWith("/settings/referral") &&
                    !pathname.startsWith("/settings/billing-team"))
                : isAccountSettingsItem
                  ? pathname === item.href ||
                    pathname.startsWith(`${item.href}/`)
                  : pathname === item.href ||
                    (item.href !== "/" && pathname.startsWith(`${item.href}/`));

              const badge = navBadges?.[item.href];
              const content = (
                <>
                  <Icon aria-hidden />
                  <span>{item.title}</span>
                  {item.comingSoon ? (
                    <Badge
                      variant="secondary"
                      className={cn(
                        "ml-auto h-5 rounded-sm px-1.5 text-[10px]",
                        "group-data-[collapsible=icon]:hidden",
                      )}
                    >
                      Soon
                    </Badge>
                  ) : badge ? (
                    <Badge
                      variant="secondary"
                      className={cn(
                        "ml-auto h-5 min-w-5 justify-center rounded-sm px-1.5 text-[10px] tabular-nums",
                        "group-data-[collapsible=icon]:hidden",
                      )}
                    >
                      {badge}
                    </Badge>
                  ) : null}
                </>
              );

              return (
                <SidebarMenuItem key={item.title}>
                  {item.comingSoon ? (
                    <SidebarMenuButton
                      disabled
                      aria-disabled="true"
                      tooltip={item.description ?? item.title}
                      className="cursor-not-allowed opacity-60"
                    >
                      {content}
                    </SidebarMenuButton>
                  ) : (
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.description ?? item.title}
                    >
                      <Link href={item.href} aria-current={isActive ? "page" : undefined}>
                        {content}
                      </Link>
                    </SidebarMenuButton>
                  )}
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </>
  );
}
