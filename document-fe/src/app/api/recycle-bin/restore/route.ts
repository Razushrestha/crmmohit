import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { ApiError } from "@/lib/api/errors";
import { recycleBinApi } from "@/lib/api/recycle-bin.api";

export const runtime = "nodejs";

const bodySchema = z.object({
  type: z.enum(["document_request", "template"]),
  id: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return fail(
        new ApiError({ status: 400, code: "validation_failed", message: "Invalid request body." }),
      );
    }
    const data = await recycleBinApi.restore(token, parsed.data);
    return ok(data);
  });
}
