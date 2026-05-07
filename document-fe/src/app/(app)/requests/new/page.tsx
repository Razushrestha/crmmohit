import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CreateRequestWizard } from "@/components/features/requests/create-request-wizard";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "New request",
};

export default async function NewRequestPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const canCreate = session.user.roles.some((r) => r === "admin" || r === "broker");
  if (!canCreate) redirect("/requests");

  return <CreateRequestWizard />;
}
