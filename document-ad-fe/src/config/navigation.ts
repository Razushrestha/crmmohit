import {
  Briefcase,
  Building2,
  ChartColumnBig,
  Cog,
  Cpu,
  DollarSign,
  FolderKanban,
  HelpCircle,
  IdCard,
  LayoutDashboard,
  LifeBuoy,
  ScrollText,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type { AuthUser } from "@/lib/api/schemas/auth";
import {
  AppPermission,
  userHasAnyPermission,
} from "@/lib/permissions";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /**
   * When true, the item is active only when pathname equals href (no prefix match).
   * Use when href is a parent path that would otherwise match sibling routes (e.g. /templates vs /templates/business).
   */
  activeExact?: boolean;
  /** If set, user must have at least one of these permissions. */
  permissions?: readonly string[];
  /**
   * If set, user must have at least one of these Spatie role names
   * (e.g. future ABAC or beta features).
   */
  roles?: readonly string[];
  comingSoon?: boolean;
  description?: string;
};

export type NavSection = {
  label: string;
  items: readonly NavItem[];
};

export const primaryNavSections: readonly NavSection[] = [
  {
    label: "Primary operations",
    items: [
      {
        title: "Dashboard",
        href: "/",
        icon: LayoutDashboard,
        description: "Cross-tenant overview",
      },
      {
        title: "Organizations",
        href: "/organizations",
        icon: Building2,
        permissions: [AppPermission.PlatformTenantsRead],
        description: "Broker tenants and settings",
      },
      {
        title: "Categories & documents",
        href: "/templates",
        icon: FolderKanban,
        activeExact: true,
        permissions: [AppPermission.PlatformTenantsRead],
        description: "Default categories and library documents by business type",
      },
      {
        title: "Subscriptions",
        href: "/subscriptions",
        icon: DollarSign,
        permissions: [AppPermission.PlatformTenantsRead],
        description: "Plans, MRR, and tenant subscription mix",
      },
      {
        title: "OCR operations",
        href: "/ocr-operations",
        icon: Cpu,
        permissions: [AppPermission.PlatformTenantsRead],
        description: "Queue health and provider performance",
      },
      {
        title: "Compliance hub",
        href: "/compliance",
        icon: ShieldCheck,
        permissions: [AppPermission.PlatformAuditView],
        description: "OTP, consent, and suspicious activity",
      },
    ],
  },
  {
    label: "Industry blueprint",
    items: [
      {
        title: "Business",
        href: "/templates/business",
        icon: Briefcase,
        permissions: [AppPermission.PlatformTenantsRead],
        description: "Register and archive business types for tenant defaults",
      },
    ],
  },
  {
    label: "System and growth",
    items: [
      {
        title: "Config center",
        href: "/config",
        icon: Cog,
        permissions: [AppPermission.PlatformTenantsRead],
        description: "Global toggles, flags, and defaults",
      },
      {
        title: "Customer success",
        href: "/support-console",
        icon: LifeBuoy,
        permissions: [AppPermission.PlatformTenantsRead],
        description: "At-risk tenants and backlog triage",
      },
      {
        title: "Analytics",
        href: "/growth",
        icon: ChartColumnBig,
        permissions: [AppPermission.PlatformTenantsRead],
        description: "Adoption, vertical performance, churn risk",
      },
      {
        title: "Audit log",
        href: "/audit",
        icon: ScrollText,
        permissions: [AppPermission.PlatformAuditView],
        description: "Global activity across all tenants",
      },
      {
        title: "Platform team",
        href: "/team",
        icon: Users,
        permissions: [AppPermission.PlatformOperatorsView],
        description: "Platform operator accounts",
      },
      {
        title: "Access",
        href: "/access",
        icon: IdCard,
        description: "Roles and permissions for your account",
      },
    ],
  },
] as const;

export const secondaryNavItems: readonly NavItem[] = [
  {
    title: "Documentation",
    href: "/docs",
    icon: HelpCircle,
    comingSoon: true,
    description: "Product and API reference",
  },
  {
    title: "Security",
    href: "/security",
    icon: ShieldCheck,
    comingSoon: true,
    description: "Controls and compliance",
  },
] as const;

/**
 * @deprecated Prefer {@link isNavItemVisible} with `AuthUser`.
 */
export function isVisibleTo(item: NavItem, roles: readonly string[]): boolean {
  if (!item.roles || item.roles.length === 0) return true;
  return item.roles.some((required) => roles.includes(required));
}

export function isNavItemVisible(item: NavItem, user: AuthUser): boolean {
  if (item.permissions?.length) {
    if (!userHasAnyPermission(user, item.permissions)) {
      return false;
    }
  }
  if (item.roles?.length) {
    if (!item.roles.some((r) => user.roles.includes(r))) {
      return false;
    }
  }
  return true;
}

export function filterSectionByAccess(
  section: NavSection,
  user: AuthUser,
): NavSection {
  return {
    label: section.label,
    items: section.items.filter((item) => isNavItemVisible(item, user)),
  };
}

/**
 * @deprecated Use {@link filterSectionByAccess}
 */
export function filterSection(
  section: NavSection,
  roles: readonly string[],
): NavSection {
  return {
    label: section.label,
    items: section.items.filter((item) => isVisibleTo(item, roles)),
  };
}
