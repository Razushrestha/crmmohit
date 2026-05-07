"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { NavItem } from "@/config/navigation";

type Props = {
  items: readonly NavItem[];
  navBadges?: Readonly<Record<string, string>>;
};

/**
 * Secondary nav — support/docs/security. Rendered at the bottom of the
 * scrollable sidebar body, above the user footer.
 */
export function NavSecondary({ items, navBadges }: Props) {
  return (
    <SidebarGroup className="mt-auto">
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const Icon = item.icon;
            const isExternal = item.href.startsWith("http") || item.href.startsWith("mailto:");
            const badge = navBadges?.[item.href];

            if (item.comingSoon) {
              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    disabled
                    aria-disabled="true"
                    size="sm"
                    tooltip={item.description ?? item.title}
                    className="cursor-not-allowed opacity-60"
                  >
                    <Icon aria-hidden />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            }

            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  size="sm"
                  tooltip={item.description ?? item.title}
                >
                  <Link
                    href={item.href}
                    target={isExternal ? "_blank" : undefined}
                    rel={isExternal ? "noopener noreferrer" : undefined}
                  >
                    <Icon aria-hidden />
                    <span>{item.title}</span>
                    {badge ? (
                      <Badge
                        variant="destructive"
                        className="ml-auto h-5 min-w-5 justify-center rounded-sm px-1.5 text-[10px] tabular-nums group-data-[collapsible=icon]:hidden"
                      >
                        {badge}
                      </Badge>
                    ) : null}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
