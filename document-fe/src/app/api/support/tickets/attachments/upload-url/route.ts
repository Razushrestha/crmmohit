import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { supportApi } from "@/lib/api/support.api";

export const runtime = "nodejs";

const bodySchema = z.object({
  filename: z.string().min(1).max(255),
  content_type: z.string().min(1),
  size_bytes: z.number().int().positive(),
  ticket_uuid: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, bodySchema);
    if (!body.ok) return body.response;

    const data = await supportApi.issueAttachmentUploadUrl(token, body.data);
    return ok(data, { status: 201 });
  });
}
