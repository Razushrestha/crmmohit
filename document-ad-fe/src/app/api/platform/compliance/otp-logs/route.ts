import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const page = url.searchParams.get("page");
    const perPage = url.searchParams.get("per_page");
    const result = url.searchParams.get("result");

    const data = await platformApi.listComplianceOtpLogs(token, {
      page: page !== null && page !== "" ? Number.parseInt(page, 10) : undefined,
      perPage:
        perPage !== null && perPage !== ""
          ? Number.parseInt(perPage, 10)
          : undefined,
      result:
        result === "failed" || result === "success" ? result : undefined,
      organization: url.searchParams.get("organization") ?? undefined,
      dateFrom: url.searchParams.get("date_from") ?? undefined,
      dateTo: url.searchParams.get("date_to") ?? undefined,
    });

    return ok(data);
  });
}
