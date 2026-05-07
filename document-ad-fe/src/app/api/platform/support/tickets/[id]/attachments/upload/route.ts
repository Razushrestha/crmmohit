import { type NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { ApiError } from "@/lib/api/errors";
import { platformApi } from "@/lib/api/platform.api";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (token) => {
    const { id } = await context.params;

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail(
        new ApiError({
          status: 400,
          code: "invalid_body",
          message: "Expected multipart form data.",
        }),
      );
    }

    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) {
      return fail(
        new ApiError({
          status: 422,
          code: "validation_error",
          message: "A non-empty file is required.",
        }),
      );
    }

    const outgoing = new FormData();
    outgoing.append("file", file);

    const data = await platformApi.uploadPlatformSupportTicketAttachment(token, id, outgoing);
    return ok(data, { status: 201 });
  });
}
