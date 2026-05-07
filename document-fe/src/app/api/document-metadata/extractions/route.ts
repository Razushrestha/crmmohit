import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentsApi } from "@/lib/api/requests.api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const page = sp.get("page");
  const perPage = sp.get("per_page");
  const filter = sp.get("filter");
  const maxConfidence = sp.get("max_confidence");

  return withAuth(async (token) => {
    const data = await documentsApi.listMetadataExtractions(token, {
      page: page ? Number(page) : undefined,
      per_page: perPage ? Number(perPage) : undefined,
      filter:
        filter === "low_confidence" || filter === "failed" || filter === "all"
          ? filter
          : undefined,
      max_confidence: maxConfidence ? Number(maxConfidence) : undefined,
    });
    return ok(data);
  });
}
