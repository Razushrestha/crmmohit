import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { teamApi } from "@/lib/api/team.api";
import { teamUpdateSchema } from "@/lib/api/schemas/team";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;
    const body = await parseJson(request, teamUpdateSchema);
    if (!body.ok) return body.response;

    const data = await teamApi.update(token, id, body.data);
    return ok(data);
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;
    const data = await teamApi.delete(token, id);
    return ok(data);
  });
}
