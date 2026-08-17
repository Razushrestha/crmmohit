import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OrganizationSettingsPage } from "@/components/features/settings/organization-settings-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Channel settings" };

export default async function SettingsChannelsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!session.user.roles.includes("admin")) {
    redirect("/settings");
  }

  return <OrganizationSettingsPage section="channels" />;
}
