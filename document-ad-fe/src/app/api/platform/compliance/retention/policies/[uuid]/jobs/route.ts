import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";
import { z } from "zod";

export const runtime = "nodejs";

const enqueueSchema = z.object({
  dry_run: z.boolean().optional(),
});

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await ctx.params;

  return withAuth(async (token) => {
    const parsed = await parseJson(request, enqueueSchema);
    if (!parsed.ok) return parsed.response;

    const data = await platformApi.enqueueComplianceRetentionJob(token, uuid, parsed.data);
    return ok(data);
  });
}
