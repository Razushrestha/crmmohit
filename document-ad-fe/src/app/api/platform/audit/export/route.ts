import { NextRequest } from "next/server";

import { getSession } from "@/lib/auth/session";
import { env } from "@/lib/env";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const upstream = new URL(`${env.BACKEND_URL}/api/v1/platform/audit-logs`);
  const params = request.nextUrl.searchParams;
  for (const key of [
    "action",
    "actor",
    "severity",
    "date_from",
    "date_to",
    "organization",
  ]) {
    const value = params.get(key);
    if (value && value.trim().length > 0) {
      upstream.searchParams.set(key, value);
    }
  }
  upstream.searchParams.set("format", "csv");

  const response = await fetch(upstream.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${session.token}`,
      Accept: "text/csv",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    return new Response("Failed to export audit log", { status: response.status });
  }

  return new Response(response.body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=UTF-8",
      "Content-Disposition":
        response.headers.get("Content-Disposition") ??
        `attachment; filename="platform-audit-${Date.now()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

