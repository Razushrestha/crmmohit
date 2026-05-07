import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { requestsApi } from "@/lib/api/requests.api";
import { patchDocumentRequestInputSchema } from "@/lib/api/schemas/requests";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const data = await requestsApi.show(token, uuid);
    return ok(data);
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const body = await parseJson(request, patchDocumentRequestInputSchema);
    if (!body.ok) return body.response;
    return ok(await requestsApi.patch(token, uuid, body.data));
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const data = await requestsApi.remove(token, uuid);
    return ok(data);
  });
}
