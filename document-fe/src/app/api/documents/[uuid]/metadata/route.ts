import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentsApi } from "@/lib/api/requests.api";
import { z } from "zod";

export const runtime = "nodejs";

const overrideSchema = z.object({
  override_data: z.record(z.string(), z.string()).refine((obj) => Object.keys(obj).length > 0),
  override_reason: z.string().min(1).max(500),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const data = await documentsApi.metadata(token, uuid);
    return ok(data);
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const body = await parseJson(request, overrideSchema);
    if (!body.ok) return body.response;
    const data = await documentsApi.updateMetadataOverride(token, uuid, body.data);
    return ok(data);
  });
}
