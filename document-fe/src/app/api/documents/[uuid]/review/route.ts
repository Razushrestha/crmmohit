import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentsApi } from "@/lib/api/requests.api";
import { reviewInputSchema } from "@/lib/api/schemas/requests";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const body = await parseJson(request, reviewInputSchema);
    if (!body.ok) return body.response;

    const data = await documentsApi.review(token, uuid, body.data);
    return ok(data);
  });
}
