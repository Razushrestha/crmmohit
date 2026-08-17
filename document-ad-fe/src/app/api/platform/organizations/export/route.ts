import { NextResponse } from "next/server";

import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";

function csvEscape(value: string | number | null | undefined): string {
  const raw = value == null ? "" : String(value);
  if (/[",\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: { code: "unauthenticated", message: "Not signed in." } },
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() || undefined;
  const subscriptionStatus =
    url.searchParams.get("subscription_status")?.trim() || undefined;
  const businessType = url.searchParams.get("business_type")?.trim() || undefined;

  const first = await platformApi.list(session.token, {
    perPage: 100,
    page: 1,
    q,
    subscriptionStatus,
    businessType,
  });

  const allItems = [...first.items];
  for (let page = 2; page <= first.meta.last_page; page += 1) {
    const next = await platformApi.list(session.token, {
      perPage: 100,
      page,
      q,
      subscriptionStatus,
      businessType,
    });
    allItems.push(...next.items);
  }

  const headers = [
    "id",
    "name",
    "slug",
    "timezone",
    "subscription_status",
    "subscription_plan",
    "team_member_limit",
    "health_score",
    "business_type",
    "retention_profile",
    "created_at",
  ];

  const rows = allItems.map((o) =>
    [
      o.id,
      o.name,
      o.slug,
      o.timezone,
      o.subscription_status ?? "",
      o.subscription_plan ?? "",
      o.team_member_limit ?? "",
      o.health_score ?? "",
      o.business_type ?? "",
      o.retention_profile ?? "",
      o.created_at ?? "",
    ]
      .map(csvEscape)
      .join(","),
  );

  const csv = [headers.join(","), ...rows].join("\n");
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tenants-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

