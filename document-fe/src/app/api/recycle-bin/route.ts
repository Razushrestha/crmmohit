import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { recycleBinApi } from "@/lib/api/recycle-bin.api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const data = await recycleBinApi.list(token, {
      page: url.searchParams.get("page") ? Number.parseInt(url.searchParams.get("page")!, 10) : 1,
      per_page: url.searchParams.get("per_page")
        ? Number.parseInt(url.searchParams.get("per_page")!, 10)
        : 20,
      q: url.searchParams.get("q") ?? undefined,
      type: (url.searchParams.get("type") as "all" | "document_request" | "template" | null) ?? "all",
    });
    return ok(data);
  });
}
