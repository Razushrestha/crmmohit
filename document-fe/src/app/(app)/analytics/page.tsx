import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AnalyticsPage } from "@/components/features/analytics/analytics-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Analytics",
};

export default async function AnalyticsRoute() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <AnalyticsPage />;
}
