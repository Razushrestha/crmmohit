import {
  AlertTriangle,
  ArrowUpRight,
  DollarSign,
  Plus,
  Zap,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { formatDistanceToNow } from "date-fns";

import { AnalyticsVerticalFilter } from "@/components/features/platform/analytics-vertical-filter";
import { PlatformKpiCard } from "@/components/features/platform/platform-kpi-card";
import { IndustryVolumeChart } from "@/components/features/platform/industry-volume-chart";
import { RevenueTrendChart } from "@/components/features/platform/revenue-trend-chart";
import { PlatformExportMenu } from "@/components/features/platform/platform-export-menu";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSession } from "@/lib/auth/session";
import { platformApi } from "@/lib/api/platform.api";
import type {
  PlatformDashboardOverview,
  PlatformIndustry,
} from "@/lib/api/schemas/platform";
import { ApiError } from "@/lib/api/errors";
import { AppPermission, userHasPermission } from "@/lib/permissions";
import {
  parseVerticalSearchParam,
  verticalKeysForOverviewApi,
} from "@/lib/platform/analytics-vertical";

type Props = {
  searchParams?: Promise<{ range?: string; vertical?: string | string[] }>;
};

function parseRange(input: string | undefined): "7d" | "30d" | "90d" | "365d" {
  if (input === "7d" || input === "30d" || input === "90d" || input === "365d") {
    return input;
  }
  return "30d";
}

function rangeLabel(range: "7d" | "30d" | "90d" | "365d"): string {
  switch (range) {
    case "7d":
      return "last 7 days";
    case "90d":
      return "last 90 days";
    case "365d":
      return "last 12 months";
    default:
      return "last 30 days";
  }
}

function formatOcrPeriodRate(kpis: PlatformDashboardOverview["kpis"]): string {
  if (kpis.ocr_success_rate_percent !== null) {
    return `${kpis.ocr_success_rate_percent.toFixed(1)}%`;
  }
  const total = kpis.ocr_completed_in_period + kpis.ocr_failed_in_period;
  if (total === 0) return "No data available";
  return `${((kpis.ocr_completed_in_period / total) * 100).toFixed(1)}%`;
}

function activityVisual(type: string): { icon: ReactNode; bg: string } {
  switch (type) {
    case "payment":
      return { icon: <DollarSign className="size-4 text-blue-600" />, bg: "bg-blue-50" };
    case "ocr_failure":
      return { icon: <AlertTriangle className="size-4 text-rose-600" />, bg: "bg-rose-50" };
    case "compliance_alert":
      return { icon: <Zap className="size-4 text-amber-600" />, bg: "bg-amber-50" };
    default:
      return { icon: <Plus className="size-4 text-emerald-600" />, bg: "bg-emerald-50" };
  }
}

function anomalyCardClass(severity: string): string {
  if (severity === "critical") return "border-rose-200 bg-rose-50";
  if (severity === "warning") return "border-amber-200 bg-amber-50";
  return "border-blue-200 bg-blue-50";
}

export default async function AdminHome({ searchParams }: Props) {
  const session = await getSession();
  if (!session) {
    return null;
  }
  const params = (await searchParams) ?? {};
  const range = parseRange(params.range);
  const canViewAudit = userHasPermission(
    session.user,
    AppPermission.PlatformAuditView,
  );

  let industries: PlatformIndustry[] = [];
  let industriesLoadError: string | null = null;
  try {
    const industriesData = await platformApi.listDocumentBlueprintIndustries(
      session.token,
    );
    industries = industriesData.items;
  } catch (err) {
    industriesLoadError =
      err instanceof ApiError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Unable to load business registry.";
  }

  if (industries.length === 0) {
    return (
      <div className="space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Cross-tenant view for system operators. Broker workflows live in the tenant app.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/organizations">
                Manage organizations
                <ArrowUpRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </header>

        {industriesLoadError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {industriesLoadError} Confirm the API is reachable and migrations are up to date, then refresh.
            </AlertDescription>
          </Alert>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>
              {industriesLoadError
                ? "Dashboard needs the business registry"
                : "Add a business to unlock analytics"}
            </CardTitle>
            <CardDescription>
              {industriesLoadError
                ? "Charts and filters load from Documents & Categories. Fix the error above or open the registry to verify businesses exist."
                : "Dashboard metrics stay hidden until at least one business type exists under Documents & Categories. Organizations you create still exist; charts only reflect registered industries."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/templates/business">
                Open Documents &amp; Categories
                <ArrowUpRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const registryKeys = industries.map((i) => i.key);
  const parsedVertical = parseVerticalSearchParam(params.vertical);
  const apiVerticalKeys = verticalKeysForOverviewApi(parsedVertical, registryKeys);

  let selectedKeysForUi: string[];
  if (parsedVertical === null) {
    selectedKeysForUi = [...registryKeys];
  } else if (parsedVertical === "empty_query") {
    selectedKeysForUi = [];
  } else {
    const matched = parsedVertical.filter((k) => registryKeys.includes(k));
    selectedKeysForUi = matched.length > 0 ? matched : [];
  }

  const exportVerticalQuery =
    params.vertical === undefined
      ? undefined
      : Array.isArray(params.vertical)
        ? params.vertical.join(",")
        : params.vertical;

  const [overviewResult] = await Promise.allSettled([
    platformApi.dashboardOverview(session.token, {
      range,
      verticalKeys: apiVerticalKeys,
    }),
  ]);
  const overviewLoadError =
    overviewResult.status === "rejected"
      ? overviewResult.reason instanceof ApiError
        ? overviewResult.reason.message
        : overviewResult.reason instanceof Error
          ? overviewResult.reason.message
          : "Unable to load dashboard overview."
      : null;
  const overview =
    overviewResult.status === "fulfilled" ? overviewResult.value : null;

  const filterBroken =
    selectedKeysForUi.length === 0 ||
    overview?.filter?.vertical_selection_empty === true;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Cross-tenant view for system operators. Broker workflows live in
            the tenant app.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PlatformExportMenu range={range} verticalQuery={exportVerticalQuery} />
          <Button variant="outline" size="sm" asChild>
            <Link href="/organizations">
              Manage organizations
              <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </header>

      <Suspense
        fallback={<p className="text-muted-foreground text-sm">Loading business filters…</p>}
      >
        <AnalyticsVerticalFilter
          industries={industries.map((i) => ({ key: i.key, label: i.label }))}
          selectedKeys={selectedKeysForUi}
        />
      </Suspense>

      {filterBroken ? (
        <Alert variant="destructive">
          <AlertDescription>
            No registered businesses match this filter.{" "}
            <Link className="font-medium underline" href={`/?range=${range}`}>
              Reset businesses filter
            </Link>{" "}
            or update keys under{" "}
            <Link className="font-medium underline" href="/templates/business">
              Business registry
            </Link>
            .
          </AlertDescription>
        </Alert>
      ) : null}

      {overview ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <PlatformKpiCard
              title="MRR"
              value={(overview.kpis.mrr_cents / 100).toLocaleString(undefined, {
                style: "currency",
                currency: "AUD",
              })}
              trend={{
                value: `${overview.kpis.revenue_growth_percent.toFixed(2)}% vs start of ${rangeLabel(range)}`,
                tone:
                  overview.kpis.revenue_growth_percent > 0
                    ? "positive"
                    : overview.kpis.revenue_growth_percent < 0
                      ? "negative"
                      : "neutral",
              }}
              gradient="brand"
            />
            <PlatformKpiCard
              title="Active tenants"
              value={String(overview.kpis.active_tenants)}
              subtitle={`${overview.kpis.trial_tenants} active trials`}
              gradient="violet"
            />
            <PlatformKpiCard
              title="Document volume"
              value={String(overview.kpis.document_uploads_in_range)}
              subtitle={`${overview.kpis.document_uploads_today} today · ${overview.kpis.document_uploads_calendar_month} this month · ${rangeLabel(range)}`}
              gradient="blue"
            />
            <PlatformKpiCard
              title="OCR success rate"
              value={formatOcrPeriodRate(overview.kpis)}
              subtitle={`Period ${rangeLabel(range)} · completed ${overview.kpis.ocr_completed_in_period} / failed ${overview.kpis.ocr_failed_in_period}`}
              trend={{
                value: `Today: ${overview.kpis.ocr_success_today} ok · ${overview.kpis.ocr_failed_today} failed`,
                tone: overview.kpis.ocr_failed_today > 0 ? "negative" : "neutral",
              }}
              gradient="orange"
            />
            <PlatformKpiCard
              title="Trials conversion pressure"
              value={String(overview.kpis.trial_tenants)}
              subtitle="trials currently active"
              gradient="green"
            />
            <PlatformKpiCard
              title="Churned (30d)"
              value={String(overview.kpis.churned_last_30_days)}
              trend={{
                value: "rolling 30-day count",
                tone: overview.kpis.churned_last_30_days > 0 ? "negative" : "neutral",
              }}
              gradient="violet"
            />
            <PlatformKpiCard
              title="Queue backlog"
              value={String(overview.kpis.ocr_queue_backlog)}
              trend={{
                value: "OCR queue pending",
                tone: overview.kpis.ocr_queue_backlog > 200 ? "negative" : "neutral",
              }}
              gradient="blue"
            />
            <PlatformKpiCard
              title="Storage utilization"
              value={`${(overview.kpis.storage_utilization_bytes / (1024 ** 3)).toFixed(1)} GB`}
              subtitle={`${overview.kpis.support_open_items} open support tickets`}
              gradient="brand"
            />
          </section>

          <section className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Revenue trend (6 months)</CardTitle>
                <CardDescription>
                  Month-end MRR snapshot reconstructed from subscription timelines (six rolling months).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <RevenueTrendChart trends={overview.trends} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Document volume by industry</CardTitle>
                <CardDescription>
                  Organizations created in {rangeLabel(range)}, grouped by business type.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <IndustryVolumeChart data={overview.industry_segmentation} />
              </CardContent>
            </Card>
          </section>
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Executive metrics unavailable</CardTitle>
            <CardDescription>
              {overviewLoadError ?? "Could not load platform overview."}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <section className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold tracking-wide uppercase">
              Live activity feed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1.5">
              {!overview ? (
                <li className="text-muted-foreground py-4 text-sm">Load dashboard metrics to see activity.</li>
              ) : overview.activity_feed.length === 0 ? (
                <li className="text-muted-foreground py-4 text-sm">No recent activity events.</li>
              ) : (
                overview.activity_feed.map((ev, idx) => {
                  const v = activityVisual(ev.type);
                  const rel =
                    Number.isNaN(Date.parse(ev.occurred_at))
                      ? ev.occurred_at
                      : formatDistanceToNow(new Date(ev.occurred_at), { addSuffix: true });
                  return (
                    <ActivityItem
                      key={ev.id}
                      icon={v.icon}
                      iconBg={v.bg}
                      title={ev.title}
                      time={rel}
                      borderBottom={idx < overview.activity_feed.length - 1}
                    />
                  );
                })
              )}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">System health</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <HealthRow
              label="OCR success (period)"
              value={overview ? formatOcrPeriodRate(overview.kpis) : "—"}
              tone="ok"
            />
            <HealthRow
              label="Queue backlog"
              value={overview ? `${overview.kpis.ocr_queue_backlog} pending/processing` : "—"}
              tone={overview && overview.kpis.ocr_queue_backlog > 200 ? "warn" : "ok"}
            />
            <HealthRow
              label="Support backlog"
              value={overview ? `${overview.kpis.support_open_items} open` : "—"}
              tone={overview && overview.kpis.support_open_items > 25 ? "warn" : "ok"}
            />
            <HealthRow
              label="Storage footprint"
              value={
                overview
                  ? `${(overview.kpis.storage_utilization_bytes / (1024 ** 4)).toFixed(2)} TB`
                  : "—"
              }
              tone="ok"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold tracking-wide uppercase">
              Anomaly alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              {!overview ? (
                <p className="text-muted-foreground">Dashboard data not loaded.</p>
              ) : overview.anomaly_alerts.length === 0 ? (
                <p className="text-muted-foreground">No rule-based anomalies detected for current signals.</p>
              ) : (
                overview.anomaly_alerts.map((a) => (
                  <div key={a.code + a.detected_at} className={`rounded-md border p-3 ${anomalyCardClass(a.severity)}`}>
                    <p className="font-semibold">{a.title}</p>
                    <p className="text-muted-foreground mt-1 text-xs">{a.message}</p>
                    <p className="mt-2 font-mono text-[10px] text-muted-foreground">Trigger: {a.trigger}</p>
                  </div>
                ))
              )}
            </div>

            {canViewAudit ? (
              <Button variant="link" className="mt-2 h-auto px-0" asChild>
                <Link href="/audit">Open audit log</Link>
              </Button>
            ) : null}
            {overview && overview.anomaly_alerts.length > 0 ? (
              <Button variant="link" className="mt-1 h-auto px-0" asChild>
                <Link href="/compliance">Open compliance hub</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function ActivityItem({
  icon,
  iconBg,
  title,
  time,
  borderBottom = true,
}: {
  icon: ReactNode;
  iconBg: string;
  title: string;
  time: string;
  borderBottom?: boolean;
}) {
  return (
    <li className={`flex items-start gap-3 py-3 ${borderBottom ? "border-b" : ""}`}>
      <span
        className={`mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-md ${iconBg}`}
      >
        {icon}
      </span>
      <div>
        <p className="text-lg font-semibold leading-tight">{title}</p>
        <p className="text-muted-foreground text-sm">{time}</p>
      </div>
    </li>
  );
}

function HealthRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "ok" | "warn";
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={tone === "ok" ? "text-emerald-600" : "text-amber-600"}>
        {value}
      </span>
    </div>
  );
}
