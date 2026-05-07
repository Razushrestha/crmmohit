import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { templateInputSchema } from "@/lib/api/schemas/templates";
import { templatesApi } from "@/lib/api/templates.api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get("include_archived") === "true";
    const q = url.searchParams.get("q") ?? undefined;

    const data = await templatesApi.list(token, {
      include_archived: includeArchived,
      q,
    });
    return ok(data);
  });
}

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, templateInputSchema);
    if (!body.ok) return body.response;

    const data = await templatesApi.create(token, body.data);
    return ok(data, { status: 201 });
  });
}
