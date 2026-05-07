import { type NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { ApiError } from "@/lib/api/errors";
import { supportApi } from "@/lib/api/support.api";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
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

    const ticketUuid = form.get("ticket_uuid");
    if (typeof ticketUuid === "string" && ticketUuid.trim() !== "") {
      outgoing.append("ticket_uuid", ticketUuid.trim());
    }

    const data = await supportApi.uploadSupportTicketAttachment(token, outgoing);
    return ok(data, { status: 201 });
  });
}
