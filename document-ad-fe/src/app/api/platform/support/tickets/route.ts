import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const perPage = url.searchParams.get("per_page");
    const page = url.searchParams.get("page");

    const data = await platformApi.listSupportTickets(token, {
      page: page !== null && page !== "" ? Number.parseInt(page, 10) : undefined,
      perPage:
        perPage !== null && perPage !== ""
          ? Number.parseInt(perPage, 10)
          : undefined,
      status: url.searchParams.get("status") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      escalated: url.searchParams.get("escalated") === "1",
    });

    return ok(data);
  });
}
