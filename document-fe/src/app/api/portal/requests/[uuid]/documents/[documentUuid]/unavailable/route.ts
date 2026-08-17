import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withPortalToken } from "@/lib/api/bff-portal";
import { portalApi } from "@/lib/api/portal.api";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string; documentUuid: string }> },
) {
  const { uuid, documentUuid } = await params;
  return withPortalToken(request, async (token) => {
    const data = await portalApi.markDocumentUnavailable(token, uuid, documentUuid);
    return ok(data);
  });
}
