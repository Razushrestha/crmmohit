import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ClientsPage } from "@/components/features/clients/clients-page";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsRoute() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.RequestsView)) redirect("/dashboard");

  return <ClientsPage />;
}
