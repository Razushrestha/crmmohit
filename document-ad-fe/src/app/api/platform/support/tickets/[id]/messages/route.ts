import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";
import { platformSupportTicketMessageCreateSchema } from "@/lib/api/schemas/platform";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;
    const data = await platformApi.listSupportTicketMessages(token, id);
    return ok(data);
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;
    const body = await parseJson(request, platformSupportTicketMessageCreateSchema);
    if (!body.ok) return body.response;

    const data = await platformApi.createSupportTicketMessage(token, id, body.data);
    return ok(data, { status: 201 });
  });
}
