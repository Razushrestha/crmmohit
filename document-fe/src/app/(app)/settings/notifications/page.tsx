import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { NotificationPreferencesForm } from "@/components/features/settings/notification-preferences-form";
import { NotificationsPill } from "@/components/features/settings/notifications-pill";
import { SettingsBreadcrumb } from "@/components/features/settings/settings-breadcrumb";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationSettingsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <SettingsBreadcrumb
          items={[
            { label: "Settings", href: "/settings" },
            { label: "Notifications" },
          ]}
        />
        <section className="border-violet-200/60 from-violet-100/55 to-background rounded-2xl border bg-gradient-to-br p-6 sm:p-8">
          <div className="space-y-4">
            <NotificationsPill />
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
              <p className="text-muted-foreground max-w-2xl text-sm text-pretty">
                Choose which updates we send to your inboxes. Product email delivery will respect
                these once your deployment enables full notification services.
              </p>
            </div>
          </div>
        </section>
      </div>

      <section aria-labelledby="notifications-preferences-heading" className="space-y-6">
        <h2 id="notifications-preferences-heading" className="sr-only">
          Notification preferences
        </h2>
        <NotificationPreferencesForm user={session.user} />
      </section>
    </div>
  );
}
