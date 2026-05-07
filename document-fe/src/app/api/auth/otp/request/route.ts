import { NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, parseJson, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { requestOtpInputSchema } from "@/lib/api/schemas/auth";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const body = await parseJson(request, requestOtpInputSchema);
  if (!body.ok) return body.response;

  try {
    const ack = await authApi.requestOtp(body.data);
    return ok(ack);
  } catch (error) {
    if (error instanceof ApiError) return fail(error);
    return unexpected(error);
  }
}
