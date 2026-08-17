import "server-only";

import { type NextResponse } from "next/server";

import { fail, unexpected } from "./bff";
import { ApiError } from "./errors";
import { clearSession, getSession } from "@/lib/auth/session";

type Handler<T> = (token: string) => Promise<T>;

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
