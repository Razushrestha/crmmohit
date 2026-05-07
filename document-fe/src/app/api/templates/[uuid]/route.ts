import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { templateInputSchema } from "@/lib/api/schemas/templates";
import { templatesApi } from "@/lib/api/templates.api";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => ok(await templatesApi.show(token, uuid)));
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const body = await parseJson(request, templateInputSchema);
    if (!body.ok) return body.response;

    return ok(await templatesApi.update(token, uuid, body.data));
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => ok(await templatesApi.remove(token, uuid)));
}
