import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";
import { z } from "zod";

export const runtime = "nodejs";

const createAlertSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  severity: z.enum(["critical", "high", "medium", "low"]),
  organization_uuid: z.string().uuid().optional().nullable(),
});

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const page = url.searchParams.get("page");
    const perPage = url.searchParams.get("per_page");

    const data = await platformApi.listComplianceAlerts(token, {
      page: page !== null && page !== "" ? Number.parseInt(page, 10) : undefined,
      perPage:
        perPage !== null && perPage !== ""
          ? Number.parseInt(perPage, 10)
          : undefined,
      severity: url.searchParams.get("severity") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      organization: url.searchParams.get("organization") ?? undefined,
    });

    return ok(data);
  });
}

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const parsed = await parseJson(request, createAlertSchema);
    if (!parsed.ok) return parsed.response;

    const data = await platformApi.createComplianceAlert(token, parsed.data);
    return ok(data);
  });
}
