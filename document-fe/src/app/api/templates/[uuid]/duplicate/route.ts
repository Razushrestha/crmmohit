import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { templatesApi } from "@/lib/api/templates.api";

export const runtime = "nodejs";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => ok(await templatesApi.duplicate(token, uuid), { status: 201 }));
}
