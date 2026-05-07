import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { RequestDetailPage } from "@/components/features/requests/request-detail-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Request",
};

export default async function RequestDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  return (
    <Suspense fallback={<p className="text-muted-foreground p-6 text-sm">Loading…</p>}>
      <RequestDetailPage uuid={id} user={session.user} />
    </Suspense>
  );
}
