import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withPortalToken } from "@/lib/api/bff-portal";
import { portalApi } from "@/lib/api/portal.api";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ uuid: string; documentUuid: string }> },
) {
  const { uuid, documentUuid } = await params;
  return withPortalToken(_request, async (token) => {
    const data = await portalApi.downloadUrl(token, uuid, documentUuid);
    return ok(data);
  });
}
