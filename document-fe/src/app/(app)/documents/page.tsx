import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DocumentsPage } from "@/components/features/documents/documents-page";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: "Documents" };

export default async function DocumentsRoute() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.DocumentsView)) redirect("/dashboard");

  return <DocumentsPage user={session.user} />;
}
