import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";
import { z } from "zod";

export const runtime = "nodejs";

const patchAlertSchema = z.object({
  status: z
    .enum(["open", "investigating", "resolved", "escalated"])
    .optional(),
  severity: z.enum(["critical", "high", "medium", "low"]).optional(),
  assigned_platform_user_uuid: z.string().uuid().nullable().optional(),
  resolution_note: z.string().nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await ctx.params;

  return withAuth(async (token) => {
    const parsed = await parseJson(request, patchAlertSchema);
    if (!parsed.ok) return parsed.response;

    const data = await platformApi.updateComplianceAlert(token, uuid, parsed.data);
    return ok(data);
  });
}
