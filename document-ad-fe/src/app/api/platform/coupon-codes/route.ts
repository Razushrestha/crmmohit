import { NextRequest } from "next/server";
import { z } from "zod";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";

const couponSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1).max(80),
  discount_type: z.enum(["flat", "percentage"]),
  discount_value: z.number().positive(),
  expires_at: z.string().nullish(),
  usage_limit: z.number().int().positive().nullish(),
  per_user_limit: z.number().int().positive().nullish(),
  scope_type: z.enum(["all", "business_type", "business"]),
  scope_value: z.string().nullish(),
  status: z.enum(["active", "inactive"]),
  usage_count: z.number().int().nonnegative().default(0),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
});

const payloadSchema = z.object({
  coupons: z.array(couponSchema),
});

export async function GET() {
  return withAuth(async (token) => {
    const config = await platformApi.configOverview(token);
    return ok({ coupons: config.coupon_codes ?? [] });
  });
}

export async function PATCH(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, payloadSchema);
    if (!body.ok) return body.response;

    await platformApi.updateConfigRaw(token, {
      coupon_codes: body.data.coupons,
    });

    const config = await platformApi.configOverview(token);
    return ok({ coupons: config.coupon_codes ?? [] });
  });
}
