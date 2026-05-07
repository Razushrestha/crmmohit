import { redirect } from "next/navigation";
import { cookies } from "next/headers";

import { getSession } from "@/lib/auth/session";

export default async function RootPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const start = (await cookies()).get("start_screen")?.value ?? "dashboard";
  const allowed = new Set(["dashboard", "requests", "templates", "analytics"]);
  const target = allowed.has(start) ? start : "dashboard";

  redirect(`/${target}`);
}
