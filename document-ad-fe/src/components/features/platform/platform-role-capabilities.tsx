import { CheckCircle2, Shield } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  isPlatformSuperAdmin,
  platformPermissionLabels,
  UserRole,
} from "@/lib/permissions";
import type { AuthUser } from "@/lib/api/schemas/auth";

const ROLE_COPY: Record<
  string,
  { title: string; items: readonly string[] }
> = {
  [UserRole.SystemOperator]: {
    title: "System operator (support)",
    items: [
      "Browse and inspect all broker organizations",
      "Use “act as organization” for tenant APIs when resolving tickets",
    ],
  },
  [UserRole.PlatformViewer]: {
    title: "Platform viewer (read only)",
    items: [
      "Browse the tenant directory and org metadata",
      "No impersonation, audit log, or staff directory by default",
    ],
  },
  [UserRole.PlatformAuditor]: {
    title: "Platform auditor (compliance)",
    items: [
      "Browse organizations and the global audit stream",
      "See which accounts are platform operators",
      "No acting-as-tenant (impersonation) for tenant APIs",
    ],
  },
};

type Props = { user: AuthUser; className?: string };

/**
 * Human-readable description of the user’s Spatie role(s) on the staff side,
 * without exposing raw policy strings. Defaults when the first role is unknown.
 */
export function PlatformRoleCapabilities({ user, className }: Props) {
  const superAd = isPlatformSuperAdmin(user);
  const role = user.roles[0] ?? UserRole.PlatformViewer;
  const data = superAd
    ? {
        title: "Platform super admin",
        items: [
          "Full platform permission set (configured super-admin email in SmartDocs).",
          "Use tenant APIs with act-as-organization when supporting brokers.",
        ],
      }
    : (ROLE_COPY[role] ?? {
        title: "Platform access",
        items: [
          "Capabilities depend on the permissions assigned to your account in SmartDocs.",
        ],
      });
  const caps = platformPermissionLabels(user.permissions ?? [], {
    superAdmin: superAd,
  });

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center gap-2">
          <span className="bg-muted text-muted-foreground flex size-8 items-center justify-center rounded-md">
            <Shield className="size-4" aria-hidden />
          </span>
          <div>
            <CardTitle className="text-base">What you can do</CardTitle>
            <CardDescription>Based on your platform role in SmartDocs</CardDescription>
          </div>
          <Badge variant="secondary" className="ml-auto max-w-[12rem] truncate text-xs">
            {superAd ? "super admin" : role.replace(/_/g, " ")}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-muted-foreground text-sm">{data.title}</p>
        <ul className="grid gap-2 sm:grid-cols-1">
          {data.items.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm">
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        {caps.length > 0 ? (
          <div>
            <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
              Effective platform permissions
            </p>
            <ul className="space-y-1.5 text-sm">
              {caps.map((c) => (
                <li key={c.id} className="flex items-start gap-2">
                  <CheckCircle2
                    className="text-primary mt-0.5 size-3.5 shrink-0"
                    aria-hidden
                  />
                  <span>{c.label}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
