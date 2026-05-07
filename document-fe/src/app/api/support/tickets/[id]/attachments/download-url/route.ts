import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { ApiError } from "@/lib/api/errors";
import { supportApi } from "@/lib/api/support.api";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;
    const storagePath = new URL(request.url).searchParams.get("storage_path")?.trim();
    if (!storagePath) {
      return fail(
        new ApiError({
          status: 422,
          code: "validation_failed",
          message: "storage_path query parameter is required.",
        }),
      );
    }

    const data = await supportApi.attachmentDownloadUrl(token, id, storagePath);
    return ok(data);
  });
}
