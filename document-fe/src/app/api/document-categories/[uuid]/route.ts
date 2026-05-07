import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentCategoriesApi } from "@/lib/api/document-categories.api";
import { documentCategoryInputSchema } from "@/lib/api/schemas/document-library";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const body = await parseJson(request, documentCategoryInputSchema);
    if (!body.ok) return body.response;
    return ok(await documentCategoriesApi.update(token, uuid, body.data));
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => ok(await documentCategoriesApi.remove(token, uuid)));
}
