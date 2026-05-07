import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentLibraryApi } from "@/lib/api/document-library.api";
import { documentLibraryItemInputSchema } from "@/lib/api/schemas/document-library";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const body = await parseJson(request, documentLibraryItemInputSchema);
    if (!body.ok) return body.response;
    return ok(await documentLibraryApi.update(token, uuid, body.data));
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => ok(await documentLibraryApi.remove(token, uuid)));
}
