import { type NextRequest, NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, parseJson, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { changePasswordInputSchema } from "@/lib/api/schemas/auth";
import { clearSession, getSession, setSession } from "@/lib/auth/session";

export const runtime = "nodejs";

/**
 * Self-service password change. Session token is not rotated (Sanctum); user payload refreshes.
 */
export async function PUT(request: NextRequest): Promise<NextResponse> {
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

  const body = await parseJson(request, changePasswordInputSchema);
  if (!body.ok) return body.response;

  try {
    const user = await authApi.changePassword(session.token, body.data);
    await setSession({ token: session.token, user });
    return ok({ user });
  } catch (error) {
    if (error instanceof ApiError && error.isAuth) {
      await clearSession();
      return fail(error);
    }
    if (error instanceof ApiError) return fail(error);
    return unexpected(error);
  }
}
