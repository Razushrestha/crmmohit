import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { teamApi } from "@/lib/api/team.api";
import { teamCreateSchema } from "@/lib/api/schemas/team";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const page = url.searchParams.get("page");
    const perPage = url.searchParams.get("per_page");

    const data = await teamApi.list(token, {
      q: url.searchParams.get("q") ?? undefined,
      page: page ? Number.parseInt(page, 10) : undefined,
      per_page: perPage ? Number.parseInt(perPage, 10) : undefined,
    });

    return ok(data);
  });
}

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, teamCreateSchema);
    if (!body.ok) return body.response;

    const data = await teamApi.create(token, body.data);
    return ok(data, { status: 201 });
  });
}
