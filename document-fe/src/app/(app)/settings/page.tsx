import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SettingsLandingPage } from "@/components/features/settings/settings-landing-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsHomePage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const isAdmin = session.user.roles.includes("admin");

  return <SettingsLandingPage showOrgSections={isAdmin} />;
}
