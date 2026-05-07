import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentsApi } from "@/lib/api/requests.api";

export const runtime = "nodejs";

const upsertSchema = z.object({
  document_type: z.string().min(1).max(64),
  template: z.string().min(1).max(255),
  is_active: z.boolean().optional(),
});

export async function GET() {
  return withAuth(async (token) => {
    const data = await documentsApi.listFilenameTemplates(token);
    return ok(data);
  });
}

export async function PUT(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, upsertSchema);
    if (!body.ok) return body.response;
    const data = await documentsApi.upsertFilenameTemplate(token, body.data);
    return ok(data);
  });
}
