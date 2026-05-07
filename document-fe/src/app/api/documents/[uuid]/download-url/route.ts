import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentsApi } from "@/lib/api/requests.api";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  const disposition = request.nextUrl.searchParams.get("disposition");
  return withAuth(async (token) => {
    const data = await documentsApi.downloadUrl(token, uuid, disposition);
    return ok(data);
  });
}
