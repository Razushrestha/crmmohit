import { NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { clearSession, getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(): Promise<NextResponse> {
  const session = await getSession();

  if (!session) {
    // Nothing to revoke — treat as idempotent success.
    await clearSession();
    return ok({ logged_out: true });
  }

  try {
    await authApi.logout(session.token);
    await clearSession();
    return ok({ logged_out: true });
  } catch (error) {
    await clearSession();
    if (error instanceof ApiError && error.isAuth) {
      // Token was already invalid upstream; treat as success for the user.
      return ok({ logged_out: true });
    }
    if (error instanceof ApiError) return fail(error);
    return unexpected(error);
  }
}
