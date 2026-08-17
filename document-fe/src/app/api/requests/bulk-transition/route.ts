import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { requestsApi } from "@/lib/api/requests.api";
import { bulkTransitionInputSchema } from "@/lib/api/schemas/requests";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, bulkTransitionInputSchema);
    if (!body.ok) return body.response;
    const data = await requestsApi.bulkTransition(token, body.data);
    return ok(data);
  });
}
