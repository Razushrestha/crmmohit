import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { OnboardingGate } from "@/components/layout/onboarding-gate";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { requiresBusinessTypeSelection } from "@/lib/auth/post-auth-destination";
import { getSession } from "@/lib/auth/session";
import { env } from "@/lib/env";

/**
 * Authenticated application shell.
 *
 * Architecture (canonical shadcn dashboard composition):
 *
 *   SidebarProvider
 *     ├── AppSidebar       (collapsible, role-gated nav)
 *     └── SidebarInset     (main column)
 *           ├── AppHeader  (sticky, trigger + breadcrumbs + theme)
 *           └── <main>     (route children)
 *
 * The sidebar's open/collapsed state persists across navigations via
 * the `sidebar_state` cookie that shadcn writes on toggle — we read it
 * on the server so the first paint matches the user's last choice and
 * we avoid a layout shift.
 */
export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (requiresBusinessTypeSelection(session.user)) {
    redirect("/onboarding/business-type");
  }

  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <OnboardingGate>
        <AppSidebar user={session.user} appName={env.NEXT_PUBLIC_APP_NAME} />

        <SidebarInset>
          <AppHeader />
          <main className="flex flex-1 flex-col gap-6 p-4 md:gap-8 md:p-6 lg:p-8">
            {children}
          </main>
        </SidebarInset>
      </OnboardingGate>
    </SidebarProvider>
  );
}
