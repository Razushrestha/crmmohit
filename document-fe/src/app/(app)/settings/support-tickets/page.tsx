import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SupportTicketCenter } from "@/components/features/settings/support-ticket-center";
import { SettingsBreadcrumb } from "@/components/features/settings/settings-breadcrumb";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Support tickets" };

export default async function SupportTicketsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <SettingsBreadcrumb
          items={[{ label: "Settings", href: "/settings" }, { label: "Support tickets" }]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">Support tickets</h1>
        <p className="text-muted-foreground text-sm">
          Report issues from your admin portal and track progress as platform updates the ticket.
        </p>
      </div>
      <SupportTicketCenter />
    </div>
  );
}
