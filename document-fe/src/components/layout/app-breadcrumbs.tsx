"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const LABEL_OVERRIDES: Record<string, string> = {
  analytics: "Analytics",
  dashboard: "Dashboard",
  requests: "Requests",
  templates: "Templates",
  clients: "Clients",
  documents: "Documents",
  "metadata-review": "Document metadata",
  "billing-team": "Billing & team management",
  audit: "Audit log",
  "recycle-bin": "Recycle bin",
  settings: "Settings",
  "filename-templates": "Filename templates",
  profile: "Profile",
  new: "New",
  edit: "Edit",
};

function toLabel(segment: string): string {
  if (LABEL_OVERRIDES[segment]) return LABEL_OVERRIDES[segment];
  return segment
    .replace(/-/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

/**
 * Derives breadcrumbs from the URL. For deep views pages should provide
 * their own breadcrumb via a `<PageHeader />` instead of this default.
 */
export function AppBreadcrumbs() {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);

  if (parts.length === 0) {
    return null;
  }

  const crumbs = parts.map((segment, index) => {
    const href = "/" + parts.slice(0, index + 1).join("/");
    const isLast = index === parts.length - 1;
    return { href, label: toLabel(segment), isLast };
  });

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => (
          <React.Fragment key={crumb.href}>
            <BreadcrumbItem className={index === 0 ? "hidden md:block" : undefined}>
              {crumb.isLast ? (
                <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link href={crumb.href}>{crumb.label}</Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
            {!crumb.isLast ? (
              <BreadcrumbSeparator
                className={index === 0 ? "hidden md:block" : undefined}
              />
            ) : null}
          </React.Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
