import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  ctx: { params: Promise<{ planId: string }> },
) {
  const { planId } = await ctx.params;

  return withAuth(async (token) => {
    const data = await platformApi.billingPlanSubscriptionUsage(token, planId);
    return ok(data);
  });
}
