import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { TemplateEditorPage } from "@/components/features/templates/template-editor-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Edit template",
};

export default async function EditTemplatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const isAuthor =
    session.user.roles.includes("admin") ||
    session.user.roles.includes("broker");
  if (!isAuthor) {
    redirect("/templates");
  }

  const { id } = await params;
  return <TemplateEditorPage mode="edit" uuid={id} />;
}
