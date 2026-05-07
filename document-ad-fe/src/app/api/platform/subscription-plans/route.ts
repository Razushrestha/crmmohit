import { z } from "zod";
import { NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";

const planSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().nullish(),
  monthly_price_cents: z.number().int().nonnegative(),
  max_users: z.number().int().positive().nullish(),
  max_documents: z.number().int().positive().nullish(),
  status: z.enum(["active", "draft", "archived"]).default("active"),
  features: z.array(z.string()).default([]),
});

const payloadSchema = z.object({
  plans: z.array(planSchema),
});

export async function GET() {
  return withAuth(async (token) => {
    const overview = await platformApi.subscriptionsOverview(token);
    return ok({ plans: overview.plan_catalog ?? [] });
  });
}

export async function PATCH(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, payloadSchema);
    if (!body.ok) return body.response;

    await platformApi.updateConfig(token, {
      billing_plans: body.data.plans,
    });

    const overview = await platformApi.subscriptionsOverview(token);
    return ok({ plans: overview.plan_catalog ?? [] });
  });
}

