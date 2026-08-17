import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { auditApi } from "@/lib/api/audit.api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const page = url.searchParams.get("page");
    const perPage = url.searchParams.get("per_page");

    const data = await auditApi.list(token, {
      q: url.searchParams.get("q") ?? undefined,
      action: url.searchParams.get("action") ?? undefined,
      request_uuid: url.searchParams.get("request_uuid") ?? undefined,
      page: page ? Number.parseInt(page, 10) : undefined,
      per_page: perPage ? Number.parseInt(perPage, 10) : undefined,
    });

    return ok(data);
  });
}
