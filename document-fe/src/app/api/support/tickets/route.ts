import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { createSupportTicketInputSchema } from "@/lib/api/schemas/support";
import { supportApi } from "@/lib/api/support.api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const perPage = url.searchParams.get("per_page");
    const page = url.searchParams.get("page");

    const data = await supportApi.list(token, {
      status: url.searchParams.get("status") ?? undefined,
      page: page !== null && page !== "" ? Number.parseInt(page, 10) : undefined,
      per_page:
        perPage !== null && perPage !== "" ? Number.parseInt(perPage, 10) : undefined,
    });

    return ok(data);
  });
}

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, createSupportTicketInputSchema);
    if (!body.ok) return body.response;

    const data = await supportApi.create(token, body.data);
    return ok(data, { status: 201 });
  });
}
