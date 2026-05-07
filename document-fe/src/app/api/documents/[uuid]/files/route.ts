import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { documentsApi } from "@/lib/api/requests.api";

export const runtime = "nodejs";

const inputSchema = z.object({
  storage_path: z.string().min(1).max(1024),
  filename: z.string().min(1).max(255),
  mime_type: z.string().min(1).max(160),
  size_bytes: z.number().int().positive().max(100 * 1024 * 1024),
  sha256: z.string().length(64).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const body = await parseJson(request, inputSchema);
    if (!body.ok) return body.response;

    const data = await documentsApi.finaliseUpload(token, uuid, body.data);
    return ok(data, { status: 201 });
  });
}
