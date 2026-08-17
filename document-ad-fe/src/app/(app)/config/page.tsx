import { redirect } from "next/navigation";

import { PlatformConfigForm } from "@/components/features/platform/platform-config-form";
import { ApiError } from "@/lib/api/errors";
import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

export default async function ProductConfigCenterPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.PlatformTenantsRead)) {
    redirect("/");
  }

  let config;
  try {
    config = await platformApi.configOverview(session.token);
  } catch (e) {
    if (e instanceof ApiError) {
      return <p className="text-destructive text-sm">{e.message}</p>;
    }
    throw e;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Product configuration center</h1>
      <p className="text-muted-foreground text-sm">
        Manage global module toggles, release flags, and workflow defaults.
      </p>
      <PlatformConfigForm
        config={config}
        canManageStripe={userHasPermission(session.user, AppPermission.PlatformTenantsManage)}
      />
    </div>
  );
}

