import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { requestsApi } from "@/lib/api/requests.api";
import { createCommentInputSchema } from "@/lib/api/schemas/requests";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const q = request.nextUrl.searchParams.get("kind");
    const kind =
      q === "comment" || q === "system" || q === "portal" || q === "all"
        ? q
        : "all";
    const data = await requestsApi.listComments(token, uuid, { kind });
    return ok(data);
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const body = await parseJson(request, createCommentInputSchema);
    if (!body.ok) return body.response;

    const data = await requestsApi.createComment(token, uuid, body.data);
    return ok(data, { status: 201 });
  });
}
