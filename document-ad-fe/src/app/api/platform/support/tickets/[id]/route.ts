import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";

const updateSchema = z.object({
  status: z.enum([
    "not_started",
    "deferred",
    "in_progress",
    "completed",
    "cancelled",
  ]),
  resolution_note: z.string().max(5000).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;
    const body = await parseJson(request, updateSchema);
    if (!body.ok) return body.response;

    const data = await platformApi.updateSupportTicket(token, id, body.data);
    return ok(data);
  });
}
