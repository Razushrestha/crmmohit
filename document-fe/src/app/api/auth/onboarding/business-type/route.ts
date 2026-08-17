import { type NextRequest } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, parseJson, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { setBusinessTypeOnboardingInputSchema } from "@/lib/api/schemas/auth";
import { getSession, setSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET() {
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
    const data = await authApi.onboardingBusinessTypes(session.token);
    return ok(data);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.isAuth) {
        const { clearSession } = await import("@/lib/auth/session");
        await clearSession();
      }
      return fail(error);
    }
    return unexpected(error);
  }
}

export async function POST(request: NextRequest) {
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

  const body = await parseJson(request, setBusinessTypeOnboardingInputSchema);
  if (!body.ok) {
    return body.response;
  }

  try {
    const user = await authApi.setBusinessTypeOnboarding(
      session.token,
      body.data,
    );
    await setSession({ token: session.token, user });
    return ok({ user });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.isAuth) {
        const { clearSession } = await import("@/lib/auth/session");
        await clearSession();
      }
      return fail(error);
    }
    return unexpected(error);
  }
}
