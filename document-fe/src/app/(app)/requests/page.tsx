import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RequestsListPage } from "@/components/features/requests/requests-list-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Requests",
};

export default async function RequestsIndexPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return <RequestsListPage user={session.user} />;
}
