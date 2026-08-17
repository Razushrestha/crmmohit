import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { platformApi } from "@/lib/api/platform.api";
import { ApiError } from "@/lib/api/errors";

export async function PlatformDashboardHome({ token }: { token: string }) {
  let overview;
  let error: string | null = null;

  try {
    overview = await platformApi.dashboardOverview(token);
  } catch (e) {
    if (e instanceof ApiError) {
      error = e.message;
    } else if (e instanceof Error) {
      error = e.message;
    } else {
      error = "Unable to load platform dashboard.";
    }
  }

  if (!overview) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Super Admin Dashboard</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          <p className="text-destructive">{error ?? "Could not load metrics."}</p>
        </CardContent>
      </Card>
    );
  }

  const { kpis } = overview;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Super Admin Dashboard
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Cross-tenant operations overview from the platform control plane.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat title="Active tenants" value={String(kpis.active_tenants)} />
        <Stat title="Trials" value={String(kpis.trial_tenants)} />
        <Stat
          title="MRR"
          value={(kpis.mrr_cents / 100).toLocaleString(undefined, {
            style: "currency",
            currency: "AUD",
          })}
        />
        <Stat
          title="ARR"
          value={(kpis.arr_cents / 100).toLocaleString(undefined, {
            style: "currency",
            currency: "AUD",
          })}
        />
        <Stat title="OCR backlog" value={String(kpis.ocr_queue_backlog)} />
        <Stat title="OCR success today" value={String(kpis.ocr_success_today)} />
        <Stat title="OCR failed today" value={String(kpis.ocr_failed_today)} />
        <Stat title="Daily docs" value={String(kpis.daily_document_volume)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Industry segmentation</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {overview.industry_segmentation.map((row) => (
              <li key={row.segment} className="flex justify-between">
                <span>{row.segment}</span>
                <span>{row.count}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground mt-4 text-xs">
            Full module pages are available in the platform admin app.
          </p>
          <Link className="text-primary text-sm hover:underline" href="/audit">
            Open audit log
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}

