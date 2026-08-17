import { NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, parseJson, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { loginInputSchema } from "@/lib/api/schemas/auth";
import { canAccessPlatformAdminConsole } from "@/lib/permissions";
import { setSession } from "@/lib/auth/session";
import { env } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const body = await parseJson(request, loginInputSchema);
  if (!body.ok) return body.response;

  try {
    const session = await authApi.login(body.data);
    if (!canAccessPlatformAdminConsole(session.user)) {
      return fail(
        new ApiError({
          status: 403,
          code: "platform_access_denied",
          message:
            "This console is for platform operators. Use the SmartDocs broker portal with a tenant account.",
        }),
      );
    }
    await setSession({ token: session.token, user: session.user });
    return ok({ user: session.user });
  } catch (error) {
    if (error instanceof ApiError) {
      if (
        process.env.NODE_ENV === "development" &&
        error.status === 401 &&
        error.code === "unauthenticated"
      ) {
        const prior =
          typeof error.details === "object" &&
          error.details !== null &&
          !Array.isArray(error.details)
            ? (error.details as Record<string, unknown>)
            : {};

        return fail(
          new ApiError({
            status: error.status,
            code: error.code,
            message: error.message,
            details: {
              ...prior,
              hint:
                "The admin BFF reached Laravel but credentials failed. In document-be run `php artisan smartdocs:ensure-local-demo` (repairs the platform demo user, including soft-deleted or duplicate rows) or `php artisan migrate:fresh --seed`. Keep Laravel running at the URL in BACKEND_URL (default http://127.0.0.1:8000). Use platform@smartdocs.local / Platform!12345 unless you customized SEED_PLATFORM_* in document-be — if you set NEXT_PUBLIC_SEED_PLATFORM_* in document-ad-fe, they must match.",
              backend_url: env.BACKEND_URL,
            },
          }),
        );
      }
      return fail(error);
    }
    return unexpected(error);
  }
}
