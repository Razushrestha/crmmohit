import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { MetadataReviewPage } from "@/components/features/metadata/metadata-review-page";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: "Document metadata" };

export default async function MetadataReviewRoute() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.DocumentsView)) {
    redirect("/dashboard");
  }

  return <MetadataReviewPage />;
}
