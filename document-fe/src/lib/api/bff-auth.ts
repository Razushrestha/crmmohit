import "server-only";

import { type NextResponse } from "next/server";

import { fail, unexpected } from "./bff";
import { ApiError } from "./errors";
import { clearSession, getSession } from "@/lib/auth/session";

type Handler<T> = (token: string) => Promise<T>;

/**
 * Run the supplied handler inside the current session context.
 *
 * Responsibilities:
 *  - Reject unauthenticated callers (401) before any work.
 *  - Convert `ApiError` thrown upstream into a structured JSON envelope
 *    response via `fail`.
 *  - Catch everything else and return a generic 500 so we never leak
 *    stack traces to the browser.
 *
 * Usage:
 *   export const POST = (req) => withAuth(async (token) => {
 *     const body = await parseJson(req, schema);
 *     if (!body.ok) return body.response;
 *     const data = await templatesApi.create(token, body.data);
 *     return ok(data, { status: 201 });
 *   });
 */
export async function withAuth<T extends NextResponse>(
  handler: Handler<T>,
): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return fail(
      new ApiError({
        status: 401,
        code: "unauthenticated",
        message: "Sign in to continue.",
      }),
    );
  }

  try {
    return await handler(session.token);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401 || error.status === 419) {
        await clearSession();
      }
      return fail(error);
    }
    return unexpected(error);
  }
}
