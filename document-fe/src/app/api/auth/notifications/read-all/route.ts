import { NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { clearSession, getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(): Promise<NextResponse> {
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

  try {
    const data = await authApi.markAllNotificationsRead(session.token);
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
