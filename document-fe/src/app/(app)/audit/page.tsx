import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuditPage } from "@/components/features/audit/audit-page";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditRoute() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.AuditView)) redirect("/dashboard");

  return (
    <Suspense fallback={<p className="text-muted-foreground p-6 text-sm">Loading audit…</p>}>
      <AuditPage />
    </Suspense>
  );
}
