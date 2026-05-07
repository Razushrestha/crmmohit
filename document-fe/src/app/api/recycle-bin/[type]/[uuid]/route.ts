import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { recycleBinApi } from "@/lib/api/recycle-bin.api";
import { ApiError } from "@/lib/api/errors";

export const runtime = "nodejs";

type RestType = "document-requests" | "templates";

function asRestType(t: string): RestType | null {
  if (t === "document-requests" || t === "templates") return t;
  return null;
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ type: string; uuid: string }> },
) {
  return withAuth(async (token) => {
    const { type, uuid } = await context.params;
    const rest = asRestType(type);
    if (rest === null) {
      return fail(
        new ApiError({ status: 400, code: "invalid_type", message: "Invalid bin item type in path." }),
      );
    }
    const data = await recycleBinApi.purge(token, rest, uuid);
    return ok(data);
  });
}
