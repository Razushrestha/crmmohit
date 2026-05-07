import {
  Activity,
  BarChart3,
  FileText,
  FileStack,
  HelpCircle,
  LayoutDashboard,
  LifeBuoy,
  CreditCard,
  Bell,
  Settings,
  ShieldCheck,
  Table2,
  Trash2,
  UploadCloud,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/**
 * Role names are the string values of `App\Domain\Enums\UserRole` on the
 * backend. Keep this list in sync with the backend's role matrix.
 */
export const ROLES = [
  "admin",
  "broker",
  "operations",
  "primary_applicant",
  "secondary_applicant",
] as const;
export type Role = (typeof ROLES)[number];

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Roles that can see the item. If omitted, visible to everyone authenticated. */
  roles?: readonly Role[];
  /** Batch 1 scope is auth-only. Non-dashboard items are flagged "coming". */
  comingSoon?: boolean;
  /** Optional short description shown on hover in collapsed sidebar. */
  description?: string;
};

export type NavSection = {
  label: string;
  items: readonly NavItem[];
};

/**
 * Primary navigation — the core workbench for internal users. External
 * applicants get their own (future) client portal, not this shell.
 */
export const primaryNavSections: readonly NavSection[] = [
  {
    label: "Workbench",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        roles: ["admin", "broker", "operations"],
        description: "Overview and activity",
      },
      {
        title: "Requests",
        href: "/requests",
        icon: FileText,
        roles: ["admin", "broker", "operations"],
        description: "Document request lifecycle",
      },
      {
        title: "Analytics",
        href: "/analytics",
        icon: BarChart3,
        roles: ["admin", "broker", "operations"],
        description: "Completion and pipeline metrics",
      },
      {
        title: "Templates",
        href: "/templates",
        icon: FileStack,
        roles: ["admin", "broker", "operations"],
        description: "Reusable request blueprints",
      },
      {
        title: "Clients",
        href: "/clients",
        icon: Users,
        roles: ["admin", "broker"],
        description: "Applicants and borrowers",
      },
      {
        title: "Documents",
        href: "/documents",
        icon: UploadCloud,
        roles: ["admin", "broker", "operations"],
        description: "Uploads and reviews",
      },
      {
        title: "Document metadata",
        href: "/metadata-review",
        icon: Table2,
        roles: ["admin", "broker", "operations"],
        description: "OCR/AI extractions and confidence",
      },
      {
        title: "Notifications",
        href: "/settings/notifications",
        icon: Bell,
        roles: ["admin", "broker", "operations"],
        description: "Email and activity preferences",
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        title: "Billing & team management",
        href: "/settings/billing-team",
        icon: CreditCard,
        roles: ["admin"],
        description: "Plan overview, team invites, and seats",
      },
      {
        title: "Audit log",
        href: "/audit",
        icon: Activity,
        roles: ["admin", "broker", "operations"],
        description: "Immutable system events",
      },
      {
        title: "Recycle bin",
        href: "/recycle-bin",
        icon: Trash2,
        roles: ["admin", "broker"],
        description: "Restore deleted requests and templates",
      },
      {
        title: "Settings",
        href: "/settings",
        icon: Settings,
        roles: ["admin"],
        description: "Account, brand, and organisation defaults",
      },
    ],
  },
] as const;

/**
 * Footer helpers — always visible, non-navigational secondary items.
 */
export const secondaryNavItems: readonly NavItem[] = [
  {
    title: "Support",
    href: "/settings/support-tickets",
    icon: LifeBuoy,
    description: "Report and track support issues",
  },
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

/** Visibility rule: explicit role list wins; otherwise show to everyone. */
export function isVisibleTo(item: NavItem, roles: readonly string[]): boolean {
  if (!item.roles || item.roles.length === 0) return true;
  return item.roles.some((required) => roles.includes(required));
}

/** Filter one section's items for a given user's roles. */
export function filterSection(
  section: NavSection,
  roles: readonly string[],
): NavSection {
  return {
    label: section.label,
    items: section.items.filter((item) => isVisibleTo(item, roles)),
  };
}
