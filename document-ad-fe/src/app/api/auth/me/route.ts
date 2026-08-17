import { authApi } from "@/lib/api/auth.api";
import { fail, ok, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { isPlatformAdminUser } from "@/lib/permissions";
import { clearSession, getSession, setSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET(): Promise<Response> {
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
    const user = await authApi.me(session.token);
    if (!isPlatformAdminUser(user)) {
      await clearSession();
      return fail(
        new ApiError({
          status: 403,
          code: "platform_access_denied",
          message: "This session is not valid for the platform admin console.",
        }),
      );
    }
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
