import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { PlatformSidebar } from "@/components/layout/platform-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getSession } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { canAccessPlatformAdminConsole } from "@/lib/permissions";

const tenantAppUrl = (() => {
  const v = (env.NEXT_PUBLIC_TENANT_APP_URL ?? "").trim();
  return v || undefined;
})();

/**
 * Platform operator shell: shadcn sidebar + sticky header, aligned with
 * the tenant `document-fe` app layout.
 */
export default async function AppGroupLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!canAccessPlatformAdminConsole(session.user)) {
    return (
      <div className="flex min-h-svh items-center justify-center p-4">
        <div className="text-muted-foreground max-w-md text-center text-sm">
          <h1 className="text-foreground mb-2 text-lg font-medium">Access restricted</h1>
          <p>
            This console is for platform staff with{" "}
            <code className="text-foreground/90">platform.tenants.read</code>. Sign in with a
            system operator or platform viewer account, or use the{" "}
            {process.env.NEXT_PUBLIC_TENANT_APP_URL ? (
              <a
                className="text-primary underline"
                href={process.env.NEXT_PUBLIC_TENANT_APP_URL}
              >
                broker portal
              </a>
            ) : (
              "broker portal"
            )}
            .
          </p>
        </div>
      </div>
    );
  }

  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <PlatformSidebar
        user={session.user}
        appName={env.NEXT_PUBLIC_APP_NAME}
        tenantAppUrl={tenantAppUrl}
      />

      <SidebarInset>
        <AppHeader />
        <main className="flex flex-1 flex-col gap-6 p-4 md:gap-8 md:p-6 lg:p-8">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
