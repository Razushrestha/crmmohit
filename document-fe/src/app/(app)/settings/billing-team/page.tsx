import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BillingTeamSettingsPage } from "@/components/features/settings/billing-team-settings-page";
import { SettingsBreadcrumb } from "@/components/features/settings/settings-breadcrumb";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: "Billing & team" };

export default async function BillingTeamSettingsRoute() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!userHasPermission(session.user, AppPermission.UsersView)) {
    redirect("/dashboard");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <SettingsBreadcrumb
          items={[
            { label: "Settings", href: "/settings" },
            { label: "Billing & team management" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Billing &amp; team management
        </h1>
        <p className="text-muted-foreground text-sm max-w-2xl">
          Plan and billing context for your workspace, and the people you have
          invited. Open this any time from the sidebar under{" "}
          <strong className="text-foreground">Billing &amp; team management</strong>.
        </p>
      </div>
      <BillingTeamSettingsPage user={session.user} />
    </div>
  );
}
