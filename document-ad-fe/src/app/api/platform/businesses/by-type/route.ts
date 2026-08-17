import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const businessType = url.searchParams.get("business_type") ?? undefined;

    const data = await platformApi.list(token, {
      perPage: 300,
      page: 1,
      businessType: businessType?.trim() || undefined,
    });

    const items = data.items.map((org) => ({
      id: org.id,
      name: org.name,
      business_type: org.business_type ?? "other",
    }));

    const businessTypes = Array.from(
      new Set(items.map((item) => item.business_type).filter(Boolean)),
    ).sort();

    return ok({
      business_types: businessTypes,
      items,
    });
  });
}
