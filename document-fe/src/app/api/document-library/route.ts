import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentLibraryApi } from "@/lib/api/document-library.api";
import { documentLibraryItemInputSchema } from "@/lib/api/schemas/document-library";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const status = (url.searchParams.get("status") as "active" | "archived" | null) ?? undefined;
    const q = url.searchParams.get("q") ?? undefined;
    return ok(await documentLibraryApi.list(token, { status, q }));
  });
}

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, documentLibraryItemInputSchema);
    if (!body.ok) return body.response;
    return ok(await documentLibraryApi.create(token, body.data), { status: 201 });
  });
}
