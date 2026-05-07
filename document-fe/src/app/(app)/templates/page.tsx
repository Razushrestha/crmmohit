import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { TemplatesListPage } from "@/components/features/templates/templates-list-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Templates",
};

export default async function TemplatesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return <TemplatesListPage user={session.user} />;
}
