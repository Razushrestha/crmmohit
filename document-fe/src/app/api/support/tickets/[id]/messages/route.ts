import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { createSupportTicketMessageInputSchema } from "@/lib/api/schemas/support";
import { supportApi } from "@/lib/api/support.api";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;
    const data = await supportApi.listMessages(token, id);
    return ok(data);
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;
    const body = await parseJson(request, createSupportTicketMessageInputSchema);
    if (!body.ok) return body.response;

    const data = await supportApi.createMessage(token, id, body.data);
    return ok(data, { status: 201 });
  });
}
