import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RolesPermissionsContent } from "@/components/features/settings/roles-permissions-content";
import { SettingsBreadcrumb } from "@/components/features/settings/settings-breadcrumb";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Roles & permissions" };

export default async function RolesPermissionsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!session.user.roles.includes("admin")) {
    redirect("/settings");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <SettingsBreadcrumb
          items={[
            { label: "Settings", href: "/settings" },
            { label: "Roles & permissions" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Roles &amp; permissions
        </h1>
        <p className="text-muted-foreground text-sm max-w-2xl">
          Review role access in detail and edit permissions for Admin, Broker,
          and Operations when your workflow needs adjustment.
        </p>
      </div>
      <RolesPermissionsContent />
    </div>
  );
}
