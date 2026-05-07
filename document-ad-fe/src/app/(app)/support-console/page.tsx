import { redirect } from "next/navigation";

import { PlatformSupportConsole } from "@/components/features/platform/platform-support-console";
import { ApiError } from "@/lib/api/errors";
import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

export default async function SupportConsolePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.PlatformTenantsRead)) {
    redirect("/");
  }

  let data;
  let tickets;
  try {
    [data, tickets] = await Promise.all([
      platformApi.supportOverview(session.token),
      platformApi.listSupportTickets(session.token, { perPage: 200 }),
    ]);
  } catch (e) {
    if (e instanceof ApiError) {
      return <p className="text-destructive text-sm">{e.message}</p>;
    }
    throw e;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Customer success</h1>
        <p className="text-muted-foreground text-sm">
          Track support demand, incoming tickets, and progress status.
        </p>
      </div>
      <PlatformSupportConsole data={data} initialTickets={tickets.items} />
    </div>
  );
}

