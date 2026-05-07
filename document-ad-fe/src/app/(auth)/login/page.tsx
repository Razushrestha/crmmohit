import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoginForm } from "@/components/login-form";
import { getSession } from "@/lib/auth/session";
import { isPlatformAdminUser } from "@/lib/permissions";

export default async function LoginPage() {
  const session = await getSession();
  if (session && isPlatformAdminUser(session.user)) {
    redirect("/");
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold">SmartDocs Admin</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Platform console — use a system operator account
          </p>
        </div>
        <Suspense fallback={<p className="text-center text-sm">Loading…</p>}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
