import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OrganizationSettingsPage } from "@/components/features/settings/organization-settings-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Brand settings" };

export default async function SettingsBrandPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!session.user.roles.includes("admin")) {
    redirect("/settings");
  }

  return <OrganizationSettingsPage />;
}
