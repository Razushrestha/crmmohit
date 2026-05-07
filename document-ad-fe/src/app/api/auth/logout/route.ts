import { authApi } from "@/lib/api/auth.api";
import { fail, ok, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { clearSession, getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(): Promise<Response> {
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
    const ack = await authApi.logout(session.token);
    if (!ack.logged_out) {
      return fail(
        new ApiError({
          status: 500,
          code: "logout_failed",
          message: "The server could not end your session.",
        }),
      );
    }
    await clearSession();
    return ok({ logged_out: true as const });
  } catch (error) {
    if (error instanceof ApiError && error.isAuth) {
      await clearSession();
      return ok({ logged_out: true as const });
    }
    if (error instanceof ApiError) return fail(error);
    return unexpected(error);
  }
}
