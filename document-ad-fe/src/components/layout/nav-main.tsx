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
import {
  filterSectionByAccess,
  type NavSection,
} from "@/config/navigation";
import type { AuthUser } from "@/lib/api/schemas/auth";
import { cn } from "@/lib/utils";

type Props = {
  sections: readonly NavSection[];
  user: AuthUser;
  navBadges?: Readonly<Record<string, string>>;
};

export function NavMain({ sections, user, navBadges }: Props) {
  const pathname = usePathname();

  const visibleSections = sections
    .map((s) => filterSectionByAccess(s, user))
    .filter((s) => s.items.length > 0);

  return (
    <>
      {visibleSections.map((section) => (
        <SidebarGroup key={section.label}>
          <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
          <SidebarMenu>
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = item.activeExact
                ? pathname === item.href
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
