import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DashboardHome } from "@/components/features/dashboard/dashboard-home";
import { PlatformDashboardHome } from "@/components/features/dashboard/platform-dashboard-home";
import { GettingStarted } from "@/components/features/dashboard/getting-started";
import { RoleCapabilities } from "@/components/features/dashboard/role-capabilities";
import { WelcomeBanner } from "@/components/features/dashboard/welcome-banner";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const { user, token } = session;
  const isPlatformUser = Boolean(user.is_platform);

  return (
    <div className="space-y-6 md:space-y-8">
      <WelcomeBanner user={user} />

      {isPlatformUser ? (
        <PlatformDashboardHome token={token} />
      ) : (
        <>
          <DashboardHome />
          <div className="grid gap-4 md:gap-6 lg:grid-cols-3">
            <RoleCapabilities user={user} />
            <GettingStarted />
          </div>
        </>
      )}
    </div>
  );
}
