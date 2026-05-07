import { NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, parseJson, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { loginInputSchema } from "@/lib/api/schemas/auth";
import { setSession } from "@/lib/auth/session";
import { env } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const body = await parseJson(request, loginInputSchema);
  if (!body.ok) return body.response;

  try {
    const session = await authApi.login(body.data);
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
                "The BFF reached Laravel but credentials failed. In document-be run: `php artisan smartdocs:ensure-local-demo` (fast) or `php artisan migrate:fresh --seed`, keep `php artisan serve`, then broker@smartdocs.local / Broker!123 unless SEED_* overrides.",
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
