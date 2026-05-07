import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withPortalToken } from "@/lib/api/bff-portal";
import { portalApi } from "@/lib/api/portal.api";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withPortalToken(request, async (token) => {
    const data = await portalApi.show(token, uuid);
    return ok(data);
  });
}
