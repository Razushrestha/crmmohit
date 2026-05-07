import Link from "next/link";
import { redirect } from "next/navigation";

import { OperatorCreateForm } from "@/components/features/platform/operator-mutate-form";
import { getSession } from "@/lib/auth/session";
import { canManagePlatformOperators } from "@/lib/permissions";

export default async function NewPlatformOperatorPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!canManagePlatformOperators(session.user)) {
    redirect("/forbidden");
  }

  return (
    <div className="max-w-2xl space-y-6">
      <p className="text-muted-foreground text-sm">
        <Link className="text-primary" href="/team">
          ← Platform team
        </Link>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">New platform user</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Creates a dedicated platform account (no broker organization). The
          user can sign in to this admin console with the role you select.
        </p>
      </div>
      <OperatorCreateForm />
    </div>
  );
}
