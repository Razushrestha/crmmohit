import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AnalyticsVerticalFilter } from "@/components/features/platform/analytics-vertical-filter";
import {
  DocumentVolumePeriodChart,
  RevenuePeriodSeriesChart,
} from "@/components/features/platform/platform-period-series-chart";
import { RevenueTrendChart } from "@/components/features/platform/revenue-trend-chart";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api/errors";
import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";
import {
  parseVerticalSearchParam,
  verticalKeysForOverviewApi,
} from "@/lib/platform/analytics-vertical";

function toPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

function toCurrency(cents: number): string {
  return (cents / 100).toLocaleString(undefined, {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 0,
  });
}

function formatOcrPeriodRate(kpis: {
  ocr_success_rate_percent: number | null;
  ocr_completed_in_period: number;
  ocr_failed_in_period: number;
}): string {
  if (kpis.ocr_success_rate_percent !== null) {
    return `${kpis.ocr_success_rate_percent.toFixed(1)}%`;
  }
  const total = kpis.ocr_completed_in_period + kpis.ocr_failed_in_period;
  if (total === 0) return "No data available";
  return `${((kpis.ocr_completed_in_period / total) * 100).toFixed(1)}%`;
}

export default async function GrowthAnalyticsPage({
  searchParams,
}: {
  searchParams?: Promise<{ vertical?: string | string[] }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.PlatformTenantsRead)) {
    redirect("/");
  }

  const params = (await searchParams) ?? {};
  const industriesData = await platformApi.listDocumentBlueprintIndustries(session.token);
  const industries = industriesData.items;

  if (industries.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Intelligence and analytics</h1>
        <p className="text-muted-foreground text-sm">
          Adoption, revenue, engagement, cohort retention, and prediction signals.
        </p>
        <Card>
          <CardHeader>
            <CardTitle>Add a business first</CardTitle>
            <CardDescription>
              Analytics stay empty until you register at least one business type in Business (sidebar).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/templates/business">Open business registry</Link>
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

  let data;
  let dashboard;
  try {
    [data, dashboard] = await Promise.all([
      platformApi.growthOverview(session.token, { verticalKeys: apiVerticalKeys }),
      platformApi.dashboardOverview(session.token, {
        range: "90d",
        verticalKeys: apiVerticalKeys,
      }),
    ]);
  } catch (e) {
    if (e instanceof ApiError) {
      return <p className="text-destructive text-sm">{e.message}</p>;
    }
    throw e;
  }

  const filterBroken =
    selectedKeysForUi.length === 0 || data.filter?.vertical_selection_empty === true;

  const totalVerticalTenants = data.vertical_profitability.reduce(
    (sum, row) => sum + row.tenants,
    0,
  );
  const topVertical = data.vertical_profitability[0];
  const cohortMaxMonthOffset = dashboard.cohorts.reduce((acc, cohort) => {
    const inner = cohort.retention.reduce((m, r) => Math.max(m, r.month_offset), 0);
    return Math.max(acc, inner);
  }, 0);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Intelligence and analytics</h1>
      <p className="text-muted-foreground text-sm">
        Adoption, revenue, engagement, cohort retention, and prediction signals.
      </p>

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
            <Link className="font-medium underline" href="/growth">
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

      <Tabs defaultValue="adoption" className="space-y-4">
        <TabsList>
          <TabsTrigger value="adoption">Adoption</TabsTrigger>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="engagement">Engagement</TabsTrigger>
          <TabsTrigger value="cohorts">Cohorts</TabsTrigger>
          <TabsTrigger value="predictions">Predictions</TabsTrigger>
        </TabsList>

        <TabsContent value="adoption" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Tenants with vertical selected</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">
                {toPercent(data.adoption.tenants_with_vertical_percent)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Tenants with seat policy</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">
                {toPercent(data.adoption.tenants_with_seat_limits_percent)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Vertical coverage</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">
                {totalVerticalTenants}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Vertical profitability mix</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {data.vertical_profitability.map((row) => (
                <div key={row.vertical} className="flex items-center justify-between rounded-md border p-2">
                  <span className="font-medium">{row.vertical}</span>
                  <span className="text-muted-foreground">
                    {row.tenants} tenants · {toCurrency(row.mrr_cents)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="revenue" className="space-y-4">
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">MRR trend (selected window)</CardTitle>
              </CardHeader>
              <CardContent>
                <RevenuePeriodSeriesChart series={dashboard.revenue_series} metric="mrr" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">ARR trend (selected window)</CardTitle>
              </CardHeader>
              <CardContent>
                <RevenuePeriodSeriesChart series={dashboard.revenue_series} metric="arr" />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">MRR snapshot (6 calendar months)</CardTitle>
              </CardHeader>
              <CardContent>
                <RevenueTrendChart trends={dashboard.trends} metric="mrr" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">ARR snapshot (6 calendar months)</CardTitle>
              </CardHeader>
              <CardContent>
                <RevenueTrendChart trends={dashboard.trends} metric="arr" />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Current MRR</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-semibold">
                {toCurrency(dashboard.kpis.mrr_cents)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Current ARR</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-semibold">
                {toCurrency(dashboard.kpis.arr_cents)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Revenue growth</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xl font-semibold">
                <div>{dashboard.kpis.revenue_growth_percent.toFixed(2)}%</div>
                <p className="text-muted-foreground text-xs font-normal">
                  (MRR now − MRR at window start) / MRR at window start · window {dashboard.filter?.range ?? "90d"}
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="engagement" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Uploads today</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-semibold">
                {dashboard.kpis.document_uploads_today}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Uploads this month</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-semibold">
                {dashboard.kpis.document_uploads_calendar_month}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">OCR success today</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-semibold">
                {dashboard.kpis.ocr_success_today}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">OCR failed today</CardTitle>
              </CardHeader>
              <CardContent className="text-xl font-semibold">
                {dashboard.kpis.ocr_failed_today}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Document volume · {dashboard.filter?.range ?? "90d"}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-3 text-xs">
                  Total uploads in window:{" "}
                  <span className="text-foreground font-medium">{dashboard.kpis.document_uploads_in_range}</span> · OCR
                  success rate: {formatOcrPeriodRate(dashboard.kpis)}
                </p>
                <DocumentVolumePeriodChart series={dashboard.document_volume_series} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Throughput notes</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground space-y-2 text-sm">
                <p>
                  Upload counts come from{" "}
                  <code className="rounded bg-muted px-1 py-0.5 text-xs">document_files.uploaded_at</code> (non-deleted
                  rows).
                </p>
                <p>OCR metrics count terminal extractions with a populated processed timestamp.</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="cohorts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cohort retention (signup month)</CardTitle>
              <p className="text-muted-foreground text-sm">
                Retention at month <em>M</em> = share of organizations created in that cohort month whose{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-xs">subscription_canceled_at</code> is null or after the
                end of month <em>M</em>.
              </p>
            </CardHeader>
            <CardContent>
              {dashboard.cohorts.every((c) => c.cohort_size === 0) ? (
                <p className="text-muted-foreground text-sm">No cohort data available for the computed windows.</p>
              ) : (
                <div className="max-w-full overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="p-2 font-medium">Cohort</th>
                        <th className="p-2 font-medium">Organizations</th>
                        {Array.from({ length: cohortMaxMonthOffset + 1 }, (_, i) => (
                          <th key={`h-${i}`} className="p-2 font-medium">
                            M{i}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.cohorts.map((c) => (
                        <tr key={c.cohort_month} className="border-t border-border/60">
                          <td className="p-2 font-medium">{c.cohort_month}</td>
                          <td className="p-2">{c.cohort_size}</td>
                          {Array.from({ length: cohortMaxMonthOffset + 1 }, (_, i) => {
                            const cell = c.retention.find((r) => r.month_offset === i);
                            const pct =
                              cell?.rate_percent === null || cell?.rate_percent === undefined
                                ? "—"
                                : `${cell.rate_percent.toFixed(1)}%`;
                            return (
                              <td key={`${c.cohort_month}-${i}`} className="p-2">
                                {c.cohort_size === 0 ? "—" : pct}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="predictions" className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Churn risk queue</CardTitle>
                <p className="text-muted-foreground text-xs">
                  Score = sum of weighted factors (past due, expired trial, suspension, low health). Higher means more
                  revenue risk.
                </p>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {dashboard.churn_risks.length === 0 ? (
                  <p className="text-muted-foreground">No tenants crossed scoring thresholds.</p>
                ) : (
                  dashboard.churn_risks.map((row) => (
                    <div key={row.organization_uuid} className="rounded-md border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          className="text-primary font-medium hover:underline"
                          href={`/organizations/${row.organization_uuid}`}
                        >
                          {row.organization_name}
                        </Link>
                        <Badge variant="warning">Risk {row.score}</Badge>
                      </div>
                      <ul className="text-muted-foreground mt-2 list-disc space-y-0.5 pl-4 text-xs">
                        {row.factors.map((f) => (
                          <li key={f.code}>
                            {f.label} (+{f.weight})
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Signals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between rounded-md border p-2">
                  <span>Top vertical by MRR (adoption survey)</span>
                  <Badge variant="info">{topVertical?.vertical ?? "N/A"}</Badge>
                </div>
                <div className="flex items-center justify-between rounded-md border p-2">
                  <span>Heuristic churn candidates (this screen)</span>
                  <Badge variant="warning">{dashboard.churn_risks.length}</Badge>
                </div>
                <div className="flex items-center justify-between rounded-md border p-2">
                  <span>Growth engine · secondary list size</span>
                  <Badge variant="secondary">{data.churn_risk_tenants.length}</Badge>
                </div>
                <p className="text-muted-foreground text-xs">
                  The primary queue uses live subscription + health fields. The smaller growth-service list may use
                  different heuristics.
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
