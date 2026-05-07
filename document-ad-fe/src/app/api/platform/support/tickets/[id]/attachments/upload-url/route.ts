import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";

const bodySchema = z.object({
  filename: z.string().min(1).max(255),
  content_type: z.string().min(1),
  size_bytes: z.number().int().positive(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;
    const body = await parseJson(request, bodySchema);
    if (!body.ok) return body.response;

    const data = await platformApi.issuePlatformSupportTicketAttachmentUploadUrl(token, id, body.data);
    return ok(data, { status: 201 });
  });
}
