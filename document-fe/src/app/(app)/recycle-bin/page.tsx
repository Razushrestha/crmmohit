import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RecycleBinPage } from "@/components/features/recycle-bin/recycle-bin-page";
import { getSession } from "@/lib/auth/session";
import { canViewRecycleBin } from "@/lib/permissions";

export const metadata: Metadata = { title: "Recycle bin" };

export default async function RecycleBinRoute() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canViewRecycleBin(session.user)) redirect("/dashboard");

  return <RecycleBinPage user={session.user} />;
}
