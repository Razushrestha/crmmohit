import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ChangePasswordForm } from "@/components/features/settings/change-password-form";
import { ProfileForm } from "@/components/features/settings/profile-form";
import { SettingsBreadcrumb } from "@/components/features/settings/settings-breadcrumb";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Profile",
};

/**
 * Server-first shell: require session, then render client forms with initial user.
 */
export default async function ProfilePage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <div className="space-y-2">
        <SettingsBreadcrumb
          items={[
            { label: "Settings", href: "/settings" },
            { label: "Profile" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-muted-foreground text-sm">
          Your account details and password for this organisation.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>
            How you appear in comments and request activity.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm user={session.user} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Security</CardTitle>
          <CardDescription>
            Change your work password. Sign-in email is not editable here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm user={session.user} />
        </CardContent>
      </Card>
    </div>
  );
}
