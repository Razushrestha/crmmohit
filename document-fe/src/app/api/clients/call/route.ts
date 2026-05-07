import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { clientsApi } from "@/lib/api/clients.api";

export const runtime = "nodejs";

const bodySchema = z.object({
  phone: z.string().min(1),
  name: z.string().min(1),
});

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, bodySchema);
    if (!body.ok) return body.response;
    return ok(await clientsApi.call(token, body.data));
  });
}
