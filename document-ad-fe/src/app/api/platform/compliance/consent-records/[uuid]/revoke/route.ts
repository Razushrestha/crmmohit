import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { ApiError } from "@/lib/api/errors";
import { platformApi } from "@/lib/api/platform.api";
import { z } from "zod";

export const runtime = "nodejs";

const revokeSchema = z.object({
  reason: z.string().optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await ctx.params;

  return withAuth(async (token) => {
    let raw: unknown = {};
    try {
      const text = await request.text();
      if (text.trim() !== "") {
        raw = JSON.parse(text) as unknown;
      }
    } catch {
      return fail(
        new ApiError({
          status: 400,
          code: "invalid_json",
          message: "Request body must be valid JSON.",
        }),
      );
    }

    const parsed = revokeSchema.safeParse(raw);
    if (!parsed.success) {
      return fail(
        new ApiError({
          status: 422,
          code: "validation_failed",
          message: "Validation failed.",
          details: { errors: parsed.error.flatten().fieldErrors },
        }),
      );
    }

    const data = await platformApi.revokeComplianceConsent(token, uuid, parsed.data);
    return ok(data);
  });
}
