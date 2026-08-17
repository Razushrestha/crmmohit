import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { TemplateDetailPage } from "@/components/features/templates/template-detail-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Template",
};

export default async function TemplateViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  return <TemplateDetailPage uuid={id} user={session.user} />;
}
