import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";
import { z } from "zod";

export const runtime = "nodejs";

const patchPolicySchema = z.object({
  name: z.string().optional(),
  region: z.string().optional().nullable(),
  business_type_key: z.string().optional().nullable(),
  doc_category: z.string().optional().nullable(),
  action: z.enum(["notify", "archive", "delete"]).optional(),
  retention_days: z.number().int().min(1).max(36500).optional(),
  legal_hold: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await ctx.params;

  return withAuth(async (token) => {
    const parsed = await parseJson(request, patchPolicySchema);
    if (!parsed.ok) return parsed.response;

    const data = await platformApi.updateComplianceRetentionPolicy(token, uuid, parsed.data);
    return ok(data);
  });
}

export async function DELETE(
  _request: NextRequest,
  ctx: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await ctx.params;

  return withAuth(async (token) => {
    const data = await platformApi.deleteComplianceRetentionPolicy(token, uuid);
    return ok(data);
  });
}
