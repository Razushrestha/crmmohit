import { Building2, IdCard, LayoutDashboard, ScrollText, Users } from "lucide-react";
import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AuthUser } from "@/lib/api/schemas/auth";
import { AppPermission, userHasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const linkItemClass = cn(
  "border-border/80 hover:border-primary/40 hover:bg-muted/50",
  "focus-visible:ring-ring flex items-start gap-3 rounded-lg border p-3 text-left transition-colors",
  "focus-visible:ring-2 focus-visible:outline-none",
);

type Props = {
  user: AuthUser;
  tenantAppUrl?: string;
};

/**
 * In-dashboard navigation to every platform section so users are not
 * dependent on the sidebar (e.g. collapsed or mobile).
 */
export function PlatformQuickLinks({ user, tenantAppUrl }: Props) {
  const canOrgs = userHasPermission(user, AppPermission.PlatformTenantsRead);
  const canAudit = userHasPermission(user, AppPermission.PlatformAuditView);
  const canTeam = userHasPermission(user, AppPermission.PlatformOperatorsView);
  const broker = (tenantAppUrl ?? "").trim() || undefined;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Platform areas</CardTitle>
        <CardDescription>
          Open any section of this admin console. The same links appear in the
          left sidebar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 sm:grid-cols-2">
          <li>
            <Link className={linkItemClass} href="/" aria-current="page">
              <LayoutDashboard
                className="text-muted-foreground mt-0.5 size-4 shrink-0"
                aria-hidden
              />
              <span>
                <span className="text-foreground block text-sm font-medium">
                  Dashboard
                </span>
                <span className="text-muted-foreground text-xs">
                  Cross-tenant overview
                </span>
              </span>
            </Link>
          </li>
          {canOrgs ? (
            <li>
              <Link className={linkItemClass} href="/organizations">
                <Building2
                  className="text-muted-foreground mt-0.5 size-4 shrink-0"
                  aria-hidden
                />
                <span>
                  <span className="text-foreground block text-sm font-medium">
                    Organizations
                  </span>
                  <span className="text-muted-foreground text-xs">
                    Broker tenants and settings
                  </span>
                </span>
              </Link>
            </li>
          ) : null}
          {canAudit ? (
            <li>
              <Link className={linkItemClass} href="/audit">
                <ScrollText
                  className="text-muted-foreground mt-0.5 size-4 shrink-0"
                  aria-hidden
                />
                <span>
                  <span className="text-foreground block text-sm font-medium">
                    Audit log
                  </span>
                  <span className="text-muted-foreground text-xs">
                    Global activity across tenants
                  </span>
                </span>
              </Link>
            </li>
          ) : null}
          {canTeam ? (
            <li>
              <Link className={linkItemClass} href="/team">
                <Users
                  className="text-muted-foreground mt-0.5 size-4 shrink-0"
                  aria-hidden
                />
                <span>
                  <span className="text-foreground block text-sm font-medium">
                    Platform team
                  </span>
                  <span className="text-muted-foreground text-xs">
                    Platform staff accounts
                  </span>
                </span>
              </Link>
            </li>
          ) : null}
          <li>
            <Link className={linkItemClass} href="/access">
              <IdCard
                className="text-muted-foreground mt-0.5 size-4 shrink-0"
                aria-hidden
              />
              <span>
                <span className="text-foreground block text-sm font-medium">
                  Access
                </span>
                <span className="text-muted-foreground text-xs">
                  Your roles and effective permissions
                </span>
              </span>
            </Link>
          </li>
        </ul>
        {broker ? (
          <p className="text-muted-foreground border-border/60 mt-4 border-t pt-4 text-sm">
            <span className="text-foreground font-medium">Broker portal: </span>
            tenant workflows (requests, documents) live in the separate broker
            app.{" "}
            <a
              className="text-primary font-medium underline-offset-4 hover:underline"
              href={broker}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open broker app
            </a>
            .
          </p>
        ) : (
          <p className="text-muted-foreground border-border/60 mt-4 border-t pt-4 text-xs">
            Set{" "}
            <code className="text-foreground/90">NEXT_PUBLIC_TENANT_APP_URL</code> to
            show a shortcut to the broker (tenant) app.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
