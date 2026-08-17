import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withPortalToken } from "@/lib/api/bff-portal";
import { portalApi } from "@/lib/api/portal.api";
import { portalConsentInputSchema } from "@/lib/api/schemas/portal";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withPortalToken(request, async (token) => {
    const body = await parseJson(request, portalConsentInputSchema);
    if (!body.ok) return body.response;

    const data = await portalApi.recordConsent(token, uuid, body.data);
    return ok(data);
  });
}
