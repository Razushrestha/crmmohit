import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ReferralSettingsPage } from "@/components/features/settings/referral-settings-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Referral" };

export default async function ReferralPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return <ReferralSettingsPage />;
}
