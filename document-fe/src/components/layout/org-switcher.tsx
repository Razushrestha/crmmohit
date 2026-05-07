"use client";

import * as React from "react";
import { FileLock2 } from "lucide-react";

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  DEFAULT_BRAND_SETTINGS,
  readBrandSettingsFromStorage,
  TWEAKS_CHANGE_EVENT,
} from "@/lib/branding";
import type { AuthUser } from "@/lib/api/schemas/auth";

type Props = {
  organization: AuthUser["organization"];
  appName: string;
};

/**
 * Sticky header inside the sidebar that shows the current tenant. Kept
 * intentionally minimal for Batch 1 — a full tenant switcher (with
 * dropdown + create-org) lands when multi-org management is built.
 */
export function OrgSwitcher({ organization, appName }: Props) {
  const [brand, setBrand] = React.useState(DEFAULT_BRAND_SETTINGS);

  React.useEffect(() => {
    const apply = () => setBrand(readBrandSettingsFromStorage());
    apply();
    window.addEventListener(TWEAKS_CHANGE_EVENT, apply);
    return () => window.removeEventListener(TWEAKS_CHANGE_EVENT, apply);
  }, []);

  const primary = brand.brandName?.trim() || organization?.name || appName;
  const secondary = organization?.slug
    ? `@${organization.slug}`
    : "Single tenant";

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
          asChild
        >
          <div>
            {brand.brandLogoDataUrl ? (
              <div className="flex aspect-square size-8 items-center justify-center overflow-hidden rounded-lg border bg-white">
                <img
                  src={brand.brandLogoDataUrl}
                  alt="Brand logo"
                  className="h-full w-full object-contain p-0.5"
                />
              </div>
            ) : (
              <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                <FileLock2 className="size-4" aria-hidden />
              </div>
            )}
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-semibold">{primary}</span>
              <span className="text-muted-foreground truncate text-xs">
                {secondary}
              </span>
            </div>
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
