import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentCategoriesApi } from "@/lib/api/document-categories.api";
import { documentCategoryInputSchema } from "@/lib/api/schemas/document-library";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const status = (url.searchParams.get("status") as "active" | "archived" | null) ?? undefined;
    const q = url.searchParams.get("q") ?? undefined;
    return ok(await documentCategoriesApi.list(token, { status, q }));
  });
}

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, documentCategoryInputSchema);
    if (!body.ok) return body.response;
    return ok(await documentCategoriesApi.create(token, body.data), { status: 201 });
  });
}
