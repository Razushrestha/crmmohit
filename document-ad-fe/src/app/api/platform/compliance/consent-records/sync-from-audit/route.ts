import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";

export async function POST() {
  return withAuth(async (token) => {
    const data = await platformApi.syncComplianceConsentFromAudit(token);
    return ok(data);
  });
}
