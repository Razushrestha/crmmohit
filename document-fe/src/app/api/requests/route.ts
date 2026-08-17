import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { requestsApi } from "@/lib/api/requests.api";
import { dashboardRangeSchema } from "@/lib/api/schemas/metrics";
import { createRequestInputSchema } from "@/lib/api/schemas/requests";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const perPage = url.searchParams.get("per_page");
    const page = url.searchParams.get("page");
    const parsedRange = dashboardRangeSchema.safeParse(url.searchParams.get("range"));
    const data = await requestsApi.list(token, {
      state: url.searchParams.get("state") ?? undefined,
      broker: url.searchParams.get("broker") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      range: parsedRange.success ? parsedRange.data : undefined,
      page:
        page !== null && page !== ""
          ? Number.parseInt(page, 10)
          : undefined,
      per_page:
        perPage !== null && perPage !== ""
          ? Number.parseInt(perPage, 10)
          : undefined,
    });
    return ok(data);
  });
}

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, createRequestInputSchema);
    if (!body.ok) return body.response;

    const data = await requestsApi.create(token, body.data);
    return ok(data, { status: 201 });
  });
}
