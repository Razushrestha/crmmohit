import { type NextRequest, NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, parseJson, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { twilioVerifyInputSchema } from "@/lib/api/schemas/auth";
import { clearSession, getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return fail(
      new ApiError({
        status: 401,
        code: "unauthenticated",
        message: "You are not signed in.",
      }),
    );
  }

  const body = await parseJson(request, twilioVerifyInputSchema);
  if (!body.ok) return body.response;

  try {
    const data = await authApi.verifyOrganizationTwilio(session.token, body.data);
    return ok(data);
  } catch (error) {
    if (error instanceof ApiError && error.isAuth) {
      await clearSession();
      return fail(error);
    }
    if (error instanceof ApiError) return fail(error);
    return unexpected(error);
  }
}
