import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { TemplateEditorPage } from "@/components/features/templates/template-editor-page";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "New template",
};

export default async function NewTemplatePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const isAuthor =
    session.user.roles.includes("admin") ||
    session.user.roles.includes("broker");
  if (!isAuthor) {
    redirect("/templates");
  }

  return <TemplateEditorPage mode="create" />;
}
