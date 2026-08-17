import { redirect } from "next/navigation";

import { PlatformSubscriptionsConsole } from "@/components/features/platform/platform-subscriptions-console";
import { ApiError } from "@/lib/api/errors";
import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

type Props = {
  searchParams?: Promise<{ tab?: string; plan?: string }>;
};

export default async function SubscriptionsOverviewPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.PlatformTenantsRead)) {
    redirect("/");
  }

  let data;
  try {
    data = await platformApi.subscriptionsOverview(session.token);
  } catch (e) {
    if (e instanceof ApiError) {
      return <p className="text-destructive text-sm">{e.message}</p>;
    }
    throw e;
  }

  const params = (await searchParams) ?? {};
  const canManagePlans = userHasPermission(session.user, AppPermission.PlatformTenantsManage);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Revenue operations</h1>
        <p className="text-muted-foreground text-sm">
          Manage plans, monitor recurring revenue, and track subscription quality (AUD).
        </p>
      </div>
      <PlatformSubscriptionsConsole
        data={data}
        canManagePlans={canManagePlans}
        initialTab={params.tab}
        highlightPlanId={params.plan}
      />
    </div>
  );
}

