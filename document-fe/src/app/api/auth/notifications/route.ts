import { NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { clearSession, getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<NextResponse> {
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
    const url = new URL(request.url);
    const perPageRaw = url.searchParams.get("per_page");
    const pageRaw = url.searchParams.get("page");
    const unread = url.searchParams.get("unread") === "1";
    const data = await authApi.notifications(session.token, {
      unread,
      per_page:
        perPageRaw !== null && perPageRaw !== ""
          ? Number.parseInt(perPageRaw, 10)
          : 20,
      page:
        pageRaw !== null && pageRaw !== ""
          ? Number.parseInt(pageRaw, 10)
          : 1,
    });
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
