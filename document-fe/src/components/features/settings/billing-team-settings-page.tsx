"use client";

import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  LifeBuoy,
  Users,
} from "lucide-react";
import Link from "next/link";

import { TeamPage } from "@/components/features/team/team-page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppPermission, userHasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/lib/api/schemas/auth";

type Props = { user: AuthUser };

/**
 * Plan summary + team management (reuses the team list & invite form).
 * Billing is informational until a payment integration exists.
 */
export function BillingTeamSettingsPage({ user }: Props) {
  const canViewTeam = userHasPermission(user, AppPermission.UsersView);
  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card border-border/80">
          <CardHeader className="space-y-1.5 pb-2">
            <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase">
              <CreditCard className="size-3.5" aria-hidden />
              Plan
            </div>
            <CardTitle className="text-lg">Workspace</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="text-muted-foreground">Organisation use — contact us for custom SLAs, SSO, and billing.</p>
            <a
              className="text-primary text-sm font-medium inline-flex items-center gap-0.5 hover:underline"
              href="mailto:support@smartdocs.local"
            >
              Talk to us
              <ExternalLink className="size-3" aria-hidden />
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="space-y-1.5 pb-2">
            <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase">
              <Users className="size-3.5" aria-hidden />
              Team
            </div>
            <CardTitle className="text-lg">Seats</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            <p>
              <span className="text-foreground font-medium">Unlimited</span>{" "}
              internal users on your workspace (fair use). Manage invites
              below.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="space-y-1.5 pb-2">
            <div className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Estimate
            </div>
            <CardTitle className="text-lg">Invoicing</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            <p className="text-muted-foreground">
              In-app card billing is not yet connected. Your deployment may use
              a separate order or MSA.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="space-y-1.5 pb-2">
            <div className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Access
            </div>
            <CardTitle className="text-base flex items-center gap-1.5">
              <CheckCircle2 className="text-emerald-600 size-4" />
              Enforced
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            <p className="text-muted-foreground">Roles and policies are applied on every API call.</p>
            <Button variant="link" className="h-auto px-0" asChild>
              <Link href="/settings/roles-permissions" className="text-sm">
                See roles & permissions
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="from-muted/40 to-background flex flex-col gap-3 rounded-xl border bg-gradient-to-b p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-foreground text-sm font-medium">Need a different plan?</p>
            <p className="text-muted-foreground text-sm max-w-prose">
              We can set up custom retention, data residency, and per-seat
              contracts for your brokerage or aggregator.
            </p>
          </div>
          <Button variant="secondary" asChild>
            <a href="mailto:support@smartdocs.local">
              <LifeBuoy className="size-4" />
              Contact support
            </a>
          </Button>
        </div>
      </div>

      {canViewTeam ? (
        <div className="space-y-4">
          <div className="from-muted/30 border-border/80 rounded-lg border bg-gradient-to-br to-transparent p-1">
            <div className="bg-card rounded-md p-4 sm:p-6">
              <TeamPage user={user} variant="settings" />
            </div>
          </div>
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          You don’t have access to the team list. Contact an org admin to adjust
          your role.
        </p>
      )}
    </div>
  );
}
