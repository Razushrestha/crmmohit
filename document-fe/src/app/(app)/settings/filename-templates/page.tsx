import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { FilenameTemplatesSettings } from "@/components/features/settings/filename-templates-settings";
import { SettingsBreadcrumb } from "@/components/features/settings/settings-breadcrumb";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Document naming" };

export default async function FilenameTemplatesRoute() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.user.roles.includes("admin")) {
    redirect("/settings");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <SettingsBreadcrumb
          items={[
            { label: "Settings", href: "/settings" },
            { label: "Document naming" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Document naming
        </h1>
        <p className="text-muted-foreground text-sm">
          How downloaded and uploaded document filenames are formed.
        </p>
      </div>
      <FilenameTemplatesSettings />
    </div>
  );
}
