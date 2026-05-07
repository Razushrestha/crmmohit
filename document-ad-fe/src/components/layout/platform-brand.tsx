"use client";

import * as React from "react";
import { Shield } from "lucide-react";
import Link from "next/link";

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

type Props = {
  appName: string;
  tenantAppUrl?: string;
};

/**
 * Replaces the tenant org switcher: shows platform app identity and an
 * optional link to the broker (tenant) app.
 */
export function PlatformBrand({ appName, tenantAppUrl }: Props) {
  const href = (tenantAppUrl ?? "").trim();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
          asChild
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                <Shield className="size-4" aria-hidden />
              </div>
              <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{appName}</span>
                <span className="text-muted-foreground truncate text-xs">
                  Platform console
                </span>
              </div>
            </div>
            {href ? (
              <Link
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary group-data-[collapsible=icon]:hidden text-xs font-medium underline-offset-4 hover:underline"
              >
                Open broker portal
              </Link>
            ) : null}
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
