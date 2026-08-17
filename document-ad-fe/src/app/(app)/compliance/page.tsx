import { redirect } from "next/navigation";

import { PlatformComplianceHub } from "@/components/features/platform/platform-compliance-hub";
import { ApiError } from "@/lib/api/errors";
import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

export default async function ComplianceHubPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.PlatformAuditView)) {
    redirect("/");
  }

  let data;
  try {
    data = await platformApi.complianceOverview(session.token);
  } catch (e) {
    if (e instanceof ApiError) {
      return <p className="text-destructive text-sm">{e.message}</p>;
    }
    throw e;
  }

  const canManage = userHasPermission(
    session.user,
    AppPermission.PlatformTenantsManage,
  );

  return (
    <PlatformComplianceHub initialOverview={data} canManage={canManage} />
  );
}
