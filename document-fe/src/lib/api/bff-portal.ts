import "server-only";

import { type NextRequest, type NextResponse } from "next/server";

import { fail, unexpected } from "./bff";
import { ApiError } from "./errors";

type Handler<T> = (token: string) => Promise<T>;

/**
 * Resolve the portal token from the inbound BFF request.
 *
 * Supports three transports in priority order so callers can pick the
 * one most convenient for their context:
 *
 *   1) `Authorization: Portal <token>` header (preferred; hides the
 *      token from logs and URL-based caches).
 *   2) `X-Portal-Token` header.
 *   3) `?token=<token>` query string (used only on the very first hit
 *      from the email link before the client stashes the token).
 */
export function resolvePortalToken(request: NextRequest): string | null {
  const auth = request.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("portal ")) {
    const raw = auth.slice(7).trim();
    if (raw.length > 0) return raw;
  }

  const headerToken = request.headers.get("x-portal-token");
  if (headerToken && headerToken.trim().length > 0) {
    return headerToken.trim();
  }

  const qs = request.nextUrl.searchParams.get("token");
  if (qs && qs.trim().length > 0) return qs.trim();

  return null;
}

/**
 * Wrap a portal-scoped BFF handler so missing/invalid tokens produce a
 * consistent 401 and upstream `ApiError`s are converted to structured
 * JSON envelopes.
 */
export async function withPortalToken<T extends NextResponse>(
  request: NextRequest,
  handler: Handler<T>,
): Promise<NextResponse> {
  const token = resolvePortalToken(request);
  if (!token) {
    return fail(
      new ApiError({
        status: 401,
        code: "portal_unauthenticated",
        message: "Missing portal token. Open the link from your email again.",
      }),
    );
  }

  try {
    return await handler(token);
  } catch (error) {
    if (error instanceof ApiError) return fail(error);
    return unexpected(error);
  }
}
