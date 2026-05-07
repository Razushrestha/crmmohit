import { NextResponse } from "next/server";

import { authApi } from "@/lib/api/auth.api";
import { fail, ok, parseJson, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { acceptInvitationInputSchema } from "@/lib/api/schemas/auth";
import { setSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const body = await parseJson(request, acceptInvitationInputSchema);
  if (!body.ok) return body.response;

  try {
    const session = await authApi.acceptInvitation(body.data);
    await setSession({ token: session.token, user: session.user });

    return ok({ user: session.user });
  } catch (error) {
    if (error instanceof ApiError) return fail(error);
    return unexpected(error);
  }
}
