"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Files,
  Loader2,
  ShieldAlert,
  Timer,
  Upload,
} from "lucide-react";

import { CircularProgress } from "@/components/features/dashboard/circular-progress";
import { ApplicantMessageIndicator } from "@/components/features/requests/applicant-message-indicator";
import { EffectiveRequestState } from "@/components/features/dashboard/effective-request-state";
import { MetricCard } from "@/components/features/dashboard/metric-card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useRequestMetrics, useRequests } from "@/hooks/use-requests";
import { ApiError } from "@/lib/api/errors";
import { formatDurationSeconds } from "@/lib/format-duration";
import type { DocumentRequest, RequestStateValue } from "@/lib/api/schemas/requests";
import { cn } from "@/lib/utils";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  const first = parts[0]!;
  const last = parts[parts.length - 1]!;
  return (first[0]! + last[0]!).toUpperCase();
}

const TERMINAL_FOR_PIPELINE: ReadonlySet<RequestStateValue> = new Set([
  "completed",
  "rejected",
  "expired",
  "archived",
]);

export function DashboardHome() {
  const metrics = useRequestMetrics();
  const active = useRequests(
    { state: "all", per_page: 32 },
    { staleTime: 20_000 },
  );
  const [openingPortalFor, setOpeningPortalFor] = React.useState<string | null>(null);

  const openPortal = React.useCallback(async (requestId: string) => {
    setOpeningPortalFor(requestId);
    try {
      const response = await fetch(`/api/requests/${requestId}/portal-link`, {
        method: "GET",
      });
      const json = await response.json();
      const url = json?.data?.url as string | undefined;
      if (!response.ok || !url) {
        throw new Error("Could not generate portal link.");
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      // Keep UX lightweight on dashboard; users can retry from request detail.
    } finally {
      setOpeningPortalFor(null);
    }
  }, []);

  const rows = React.useMemo(() => {
    const list = (active.data?.items ?? []).filter(
      (r) => !TERMINAL_FOR_PIPELINE.has(r.state.value),
    );
    return [...list].sort((a, b) => {
      if (a.is_overdue !== b.is_overdue) return a.is_overdue ? -1 : 1;
      const ta = a.updated_at ? new Date(a.updated_at).getTime() : 0;
      const tb = b.updated_at ? new Date(b.updated_at).getTime() : 0;
      return tb - ta;
    }).slice(0, 8);
  }, [active.data]);

  const documentStatusRows = React.useMemo(() => {
    const counts = {
      approved: 0,
      pending: 0,
      underReview: 0,
      rejected: 0,
      uploaded: 0,
    };

    for (const request of active.data?.items ?? []) {
      for (const doc of request.documents ?? []) {
        if (doc.status === "approved") {
          counts.approved += 1;
          continue;
        }
        if (doc.status === "rejected") {
          counts.rejected += 1;
          continue;
        }
        if (doc.status === "requested") {
          counts.pending += 1;
          continue;
        }
        if (doc.status === "submitted") {
          if (request.state.value === "awaiting_review") {
            counts.underReview += 1;
          } else {
            counts.uploaded += 1;
          }
        }
      }
    }

    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

    return [
      { label: "Approved", count: counts.approved, percent: pct(counts.approved), barClass: "bg-green-gradient" },
      { label: "Pending", count: counts.pending, percent: pct(counts.pending), barClass: "bg-violet-gradient" },
      { label: "Under Review", count: counts.underReview, percent: pct(counts.underReview), barClass: "bg-orange-gradient" },
      { label: "Rejected", count: counts.rejected, percent: pct(counts.rejected), barClass: "bg-brand-gradient" },
      { label: "Uploaded", count: counts.uploaded, percent: pct(counts.uploaded), barClass: "bg-blue-gradient" },
    ];
  }, [active.data?.items]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Pipeline health, active requests, and what needs attention.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/requests">
            View all requests
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </Button>
      </header>

      <section
        aria-label="Key metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        {metrics.isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="bg-brand-gradient/20 flex h-28 animate-pulse rounded-2xl border border-white/30"
            />
          ))
        ) : metrics.isError ? (
          <div className="text-destructive col-span-full text-sm">
            {metrics.error instanceof ApiError
              ? metrics.error.message
              : "Could not load metrics."}
          </div>
        ) : (
          <>
            <MetricCard
              label="Active requests"
              value={String(metrics.data?.total_requests ?? 0)}
              hint="Excluding completed & closed"
              icon={Files}
              tone="brand"
            />
            <MetricCard
              label="Completed"
              value={String(metrics.data?.completed_this_month ?? 0)}
              hint="Finished in selected window (last 30 days by default)"
              icon={CheckCircle2}
              tone="green"
            />
            <MetricCard
              label="Avg. full cycle"
              value={formatDurationSeconds(metrics.data?.avg_seconds_to_complete ?? null)}
              hint="Created → completed (includes staff approval)"
              icon={Timer}
              tone="blue"
            />
            <MetricCard
              label="Avg. client upload"
              value={formatDurationSeconds(metrics.data?.avg_seconds_to_first_upload ?? null)}
              hint="Invite → first file uploaded"
              icon={Upload}
              tone="orange"
            />
            <MetricCard
              label="Awaiting review"
              value={String(metrics.data?.awaiting_review ?? 0)}
              hint="Needs action"
              icon={Clock}
              tone="violet"
            />
            <MetricCard
              label="At risk"
              value={String(metrics.data?.at_risk ?? 0)}
              hint="Open requests past their due date (set deadline when creating the request)"
              icon={ShieldAlert}
              tone="orange"
            />
          </>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Active requests</CardTitle>
              <CardDescription>
                Recently updated — co-applicant and scenario from your request
                records.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs">
              <Link href="/requests">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {active.isLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="text-muted-foreground size-8 animate-spin" />
              </div>
            ) : active.isError ? (
              <p className="text-destructive text-sm">
                {active.error instanceof ApiError
                  ? active.error.message
                  : "Could not load requests."}
              </p>
            ) : rows.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center text-sm">
                No requests yet.{" "}
                <Link href="/requests/new" className="text-primary font-medium underline">
                  Create one
                </Link>
                .
              </p>
            ) : (
              <ol className="space-y-3">
                {rows.map((req) => (
                  <ActiveRequestRow
                    key={req.id}
                    request={req}
                    onOpenPortal={() => void openPortal(req.id)}
                    openingPortal={openingPortalFor === req.id}
                  />
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <PortfolioCard
            percent={metrics.data?.average_progress ?? 0}
            byState={metrics.data?.by_state}
          />
          <AlertsCard alerts={metrics.data?.alerts ?? []} loading={metrics.isLoading} />
          <DocumentsByStatusCard rows={documentStatusRows} loading={active.isLoading} />
        </div>
      </div>
    </div>
  );
}

function ActiveRequestRow({
  request,
  onOpenPortal,
  openingPortal,
}: {
  request: DocumentRequest;
  onOpenPortal: () => void;
  openingPortal: boolean;
}) {
  const progress = request.progress;
  const pct = progress
    ? progress.required_total > 0
      ? progress.required_percent
      : progress.percent
    : 0;
  const missing = progress?.missing_required ?? 0;

  const secondary = request.has_secondary_applicant
    ? request.secondary_applicant?.name
    : null;

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/50 bg-[linear-gradient(135deg,rgba(236,72,153,0.08),rgba(99,102,241,0.08))] p-3 shadow-sm">
      <Avatar className="size-10">
        <AvatarFallback className="text-xs font-medium">
          {initials(request.primary_applicant.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/requests/${request.id}`}
            className="truncate font-medium hover:underline"
          >
            {request.primary_applicant.name}
          </Link>
          <ApplicantMessageIndicator
            requestId={request.id}
            count={request.applicant_message_count ?? 0}
          />
          <EffectiveRequestState request={request} />
        </div>
        <p className="text-muted-foreground truncate text-xs">
          {request.reference}
          {request.loan_scenario ? ` · ${request.loan_scenario}` : ""}
          {secondary ? ` · ${secondary}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <CircularProgress
            value={pct}
            size={36}
            centerLabel={`${pct}%`}
            aria-label={`${pct}% done`}
          />
        </div>
        {missing > 0 ? (
          <Badge variant="secondary" className="whitespace-nowrap text-[10px]">
            {missing} missing
          </Badge>
        ) : null}
        <Button
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={onOpenPortal}
          disabled={openingPortal}
        >
          {openingPortal ? (
            <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
          ) : null}
          Client view
        </Button>
      </div>
    </li>
  );
}

function PortfolioCard({
  percent,
  byState,
}: {
  percent: number;
  byState?: Record<string, number>;
}) {
  const p = Math.min(100, Math.max(0, percent));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Portfolio health</CardTitle>
        <CardDescription>
          Average required-doc completion (active requests, recent sample)
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4">
        <div
          className="relative grid size-32 place-items-center rounded-full"
          style={{
            background: `conic-gradient(#ec4899 ${p * 1.8}deg, #8b5cf6 ${p * 3.6}deg, hsl(var(--muted)) 0)`,
          }}
        >
          <div className="bg-card flex size-20 flex-col items-center justify-center rounded-full shadow-inner">
            <span className="text-2xl font-semibold tabular-nums">{p}%</span>
            <span className="text-muted-foreground text-[10px] uppercase">avg</span>
          </div>
        </div>
        {byState && Object.keys(byState).length > 0 ? (
          <ul className="text-muted-foreground w-full space-y-1 text-xs">
            {Object.entries(byState)
              .filter(([, n]) => n > 0)
              .slice(0, 5)
              .map(([k, n]) => (
                <li key={k} className="flex justify-between gap-2">
                  <span className="capitalize">{k.replace(/_/g, " ")}</span>
                  <span className="tabular-nums">{n}</span>
                </li>
              ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}

function AlertsCard({
  alerts,
  loading,
}: {
  alerts: Array<{
    type: string;
    request_id: string;
    headline: string;
    subline: string | null;
  }>;
  loading: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Alerts</CardTitle>
        <CardDescription>Overdue and review queue</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="bg-muted/40 h-24 animate-pulse rounded-md" />
        ) : alerts.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nothing urgent right now.</p>
        ) : (
          <ul className="space-y-3">
            {alerts.map((a) => (
              <li key={`${a.type}-${a.request_id}`}>
                <Link
                  href={`/requests/${a.request_id}`}
                  className={cn(
                    "flex gap-2 rounded-xl border p-2 text-sm transition-all hover:-translate-y-0.5",
                    a.type === "at_risk" &&
                      "border-transparent bg-[linear-gradient(135deg,rgba(245,158,11,0.12),rgba(251,113,133,0.14))]",
                    a.type === "awaiting_review" &&
                      "border-transparent bg-[linear-gradient(135deg,rgba(56,189,248,0.1),rgba(99,102,241,0.16))]",
                  )}
                >
                  {a.type === "at_risk" ? (
                    <AlertTriangle
                      className="mt-0.5 size-4 shrink-0 text-rose-500"
                      aria-hidden
                    />
                  ) : (
                    <Clock
                      className="mt-0.5 size-4 shrink-0 text-amber-500"
                      aria-hidden
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium leading-snug">{a.headline}</p>
                    {a.subline ? (
                      <p className="text-muted-foreground truncate text-xs">{a.subline}</p>
                    ) : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function DocumentsByStatusCard({
  rows,
  loading,
}: {
  rows: Array<{ label: string; count: number; percent: number; barClass: string }>;
  loading: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Documents by Status</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="bg-muted/40 h-36 animate-pulse rounded-md" />
        ) : (
          <ul className="space-y-4">
            {rows.map((row) => (
              <li key={row.label}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium">{row.label}</span>
                  <span className="font-semibold tabular-nums">
                    {row.count} ({row.percent}%)
                  </span>
                </div>
                <div className="bg-muted h-2.5 w-full rounded-full">
                  <div
                    className={`h-full rounded-full ${row.barClass}`}
                    style={{ width: `${Math.max(0, Math.min(100, row.percent))}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
