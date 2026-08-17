import { type NextRequest, NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, parseJson, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { updateOrganizationSettingsInputSchema } from "@/lib/api/schemas/auth";
import { clearSession, getSession, setSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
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
    const data = await authApi.organizationSettings(session.token);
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

export async function PATCH(request: NextRequest): Promise<NextResponse> {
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

  const body = await parseJson(request, updateOrganizationSettingsInputSchema);
  if (!body.ok) return body.response;

  try {
    const data = await authApi.updateOrganizationSettings(session.token, body.data);
    // Refresh session.user.organization so app shell picks up updated title/business info.
    const user = await authApi.me(session.token);
    await setSession({ token: session.token, user });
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

