import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";
import { z } from "zod";

export const runtime = "nodejs";

const noteSchema = z.object({
  body: z.string().min(1),
});

export async function GET(
  _request: NextRequest,
  ctx: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await ctx.params;

  return withAuth(async (token) => {
    const data = await platformApi.listComplianceAlertNotes(token, uuid);
    return ok(data);
  });
}

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await ctx.params;

  return withAuth(async (token) => {
    const parsed = await parseJson(request, noteSchema);
    if (!parsed.ok) return parsed.response;

    const data = await platformApi.createComplianceAlertNote(token, uuid, parsed.data);
    return ok(data);
  });
}
