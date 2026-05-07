import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { requestsApi } from "@/lib/api/requests.api";
import { updateRequestRemindersInputSchema } from "@/lib/api/schemas/requests";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await params;
  return withAuth(async (token) => {
    const body = await parseJson(request, updateRequestRemindersInputSchema);
    if (!body.ok) return body.response;
    return ok(await requestsApi.updateReminders(token, uuid, body.data));
  });
}
