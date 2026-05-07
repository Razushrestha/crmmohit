"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlarmClock,
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  ChevronDown,
  ClipboardList,
  Download,
  Gauge,
  GitBranch,
  Loader2,
  RefreshCcw,
  ShieldCheck,
  TriangleAlert,
  Upload,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuditLogsAllPagesForAction } from "@/hooks/use-audit";
import { useRequestMetrics, useRequestsAllInRange } from "@/hooks/use-requests";
import type { TenantAuditItem } from "@/lib/api/schemas/audit";
import type { DashboardRange } from "@/lib/api/schemas/metrics";
import type { DocumentRequest } from "@/lib/api/schemas/requests";
import {
  downloadAnalyticsPdf,
  downloadAnalyticsPptx,
} from "@/lib/analytics-visual-export";
import { formatAdaptiveAnalyticsDuration, formatDurationSeconds } from "@/lib/format-duration";
import { toast } from "sonner";

const STATUS_ORDER = [
  { key: "draft", label: "Draft" },
  { key: "sent", label: "Sent" },
  { key: "viewed", label: "Viewed" },
  { key: "in_progress", label: "In Progress" },
  { key: "awaiting_review", label: "Awaiting Review" },
  { key: "completed", label: "Completed" },
  { key: "rejected", label: "Rejected" },
  { key: "expired", label: "Expired" },
  { key: "archived", label: "Archived" },
] as const;

/** Workflow pipeline donut + breakdown list order (Draft/Archived roll into Other when present). */
const PIPELINE_DONUT_ROWS = [
  { key: "in_progress", label: "In Progress" },
  { key: "awaiting_review", label: "Awaiting Review" },
  { key: "completed", label: "Completed" },
  { key: "rejected", label: "Rejected" },
  { key: "sent", label: "Sent" },
  { key: "viewed", label: "Viewed" },
  { key: "expired", label: "Expired" },
] as const;

function pipelineSegmentColor(key: string): string {
  switch (key) {
    case "completed":
      return "#22c55e";
    case "in_progress":
      return "#3b82f6";
    case "awaiting_review":
      return "#eab308";
    case "rejected":
      return "#ef4444";
    case "sent":
      return "#6366f1";
    case "viewed":
      return "#14b8a6";
    case "expired":
      return "#ea580c";
    case "other":
      return "#cbd5e1";
    default:
      return "#64748b";
  }
}

function aggregateStatesFromRows(rows: Array<{ state: string }>): Record<string, number> {
  const byState: Record<string, number> = {};
  for (const row of rows) {
    byState[row.state] = (byState[row.state] ?? 0) + 1;
  }
  return byState;
}

type PipelineArcSegment = {
  key: string;
  label: string;
  count: number;
  pct: number;
  color: string;
  /** Arc start angle in degrees (-90 = top, clockwise positive). */
  startDeg: number;
  sweepDeg: number;
  midDeg: number;
};

function computePipelineDonut(byState: Record<string, number> | undefined): {
  total: number;
  rows: Array<{ key: string; label: string; count: number; pct: number }>;
  arcs: PipelineArcSegment[];
} {
  const state = byState ?? {};
  const total = sumByState(state);
  const listedKeys = new Set<string>(PIPELINE_DONUT_ROWS.map((r) => r.key));

  let otherCount = 0;
  for (const [k, raw] of Object.entries(state)) {
    if (!listedKeys.has(k)) otherCount += Number(raw ?? 0);
  }

  const rows: Array<{ key: string; label: string; count: number; pct: number }> = [];
  for (const { key, label } of PIPELINE_DONUT_ROWS) {
    const count = Number(state[key] ?? 0);
    const pct = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
    rows.push({ key, label, count, pct });
  }
  if (otherCount > 0) {
    rows.push({
      key: "other",
      label: "Other",
      count: otherCount,
      pct: total > 0 ? Math.round((otherCount / total) * 1000) / 10 : 0,
    });
  }

  const gradientSegments: Array<{ key: string; count: number }> = [
    ...PIPELINE_DONUT_ROWS.map(({ key }) => ({ key, count: Number(state[key] ?? 0) })),
    ...(otherCount > 0 ? [{ key: "other" as const, count: otherCount }] : []),
  ];

  const positive = gradientSegments.filter((s) => s.count > 0);
  const gapDeg = 3.25;
  const arcs: PipelineArcSegment[] = [];

  if (total > 0 && positive.length > 0) {
    const gapTotal = gapDeg * positive.length;
    const usable = 360 - gapTotal;
    let cursor = -90 + gapDeg / 2;
    for (const seg of positive) {
      const sweep = (seg.count / total) * usable;
      const mid = cursor + sweep / 2;
      const label =
        seg.key === "other"
          ? "Other"
          : (PIPELINE_DONUT_ROWS.find((r) => r.key === seg.key)?.label ?? seg.key);
      const pct = Math.round((seg.count / total) * 1000) / 10;
      arcs.push({
        key: seg.key,
        label,
        count: seg.count,
        pct,
        color: pipelineSegmentColor(seg.key),
        startDeg: cursor,
        sweepDeg: sweep,
        midDeg: mid,
      });
      cursor += sweep + gapDeg;
    }
  }

  return {
    total,
    rows,
    arcs,
  };
}

type CsvValue = string | number | boolean | null | undefined;

const RANGE_OPTIONS: { value: DashboardRange; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "365d", label: "Last 12 months" },
];

const RANGE_TO_DAYS: Record<DashboardRange, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "365d": 365,
};

const TERMINAL_STATES = new Set([
  "completed",
  "rejected",
  "expired",
  "archived",
]);

/** Minimum requests in view to show cohort Client Reliability Score. */
const CLIENT_RELIABILITY_MIN_SAMPLE = 5;

/**
 * Transparent weights for Client Reliability Score (sum = 1).
 * rejectionFreeRequests / overdueFreeRequests multiply scores derived from (100 − issue rate %).
 */
const CLIENT_RELIABILITY_WEIGHTS = {
  completion: 0.35,
  rejectionFreeRequests: 0.25,
  overdueFreeRequests: 0.25,
  engagement: 0.15,
} as const;

const ENGAGEMENT_VIEW_WEIGHT = 0.55;
const ENGAGEMENT_RESPONSE_WEIGHT = 0.45;
/** Speed component when cohort has no measurable average client response time. */
const ENGAGEMENT_SPEED_NEUTRAL = 52;
/** Client response slower than this (seconds) scores ~0 on the speed slice of engagement. */
const CLIENT_RESPONSE_REFERENCE_SECONDS = 7 * 86_400;

const ENGAGEMENT_TIER_HIGH_MIN = 72;
const ENGAGEMENT_TIER_MEDIUM_MIN = 44;

const RELIABILITY_ROW_REJECTION_UNIT_PENALTY = 25;
const RELIABILITY_ROW_ENGAGEMENT_VIEW_TOUCHED = 100;
const RELIABILITY_ROW_ENGAGEMENT_VIEW_NEUTRAL = 58;
const RELIABILITY_ROW_ENGAGEMENT_VIEW_COLD = 40;
const RELIABILITY_ROW_RESPONSE_FALLBACK_TOUCHED = 72;
const RELIABILITY_ROW_RESPONSE_FALLBACK_COLD = 45;

const HINT_REJECTION_PCT = 22;
const HINT_OVERDUE_PCT = 12;
const HINT_COMPLETION_PCT = 72;

type ClientReliabilityCohort = {
  score: number;
  completionPct: number;
  rejectionRequestPct: number;
  overduePct: number;
  viewedPct: number;
  engagementScore: number;
  engagementTier: "High" | "Medium" | "Low";
  hints: string[];
};

function sumByState(byState: Record<string, number> | undefined): number {
  if (!byState) return 0;
  return Object.values(byState).reduce((sum, n) => sum + n, 0);
}

/** Whole-number cadence line for the Requests Completed KPI (no decimal rates). */
function formatHumanCompletionCadence(completed: number, periodDays: number): string | null {
  if (completed <= 0 || periodDays <= 0) return null;
  const daysPerCompletion = periodDays / completed;
  if (daysPerCompletion >= 1) {
    const low = Math.floor(daysPerCompletion);
    const high = Math.ceil(daysPerCompletion);
    if (high <= 1) return "~1 every day";
    if (low === high) return `~1 every ${low} days`;
    return `~1 every ${low}–${high} days`;
  }
  const perDay = completed / periodDays;
  const rounded = Math.max(1, Math.round(perDay));
  if (rounded <= 1) return "~1 per day";
  return `~${rounded} per day`;
}

function formatRequestsCompletedDetail(
  completedCount: number,
  periodDays: number,
  periodLabel: string,
): string {
  if (completedCount <= 0) return periodLabel;
  const cadence = formatHumanCompletionCadence(completedCount, periodDays);
  return cadence ? `${periodLabel} • ${cadence}` : periodLabel;
}

function requestUuidFromAuditRow(row: TenantAuditItem): string | null {
  const meta = row.metadata;
  if (meta && typeof meta === "object" && "request_uuid" in meta) {
    const v = (meta as { request_uuid?: unknown }).request_uuid;
    if (typeof v === "string" && v.length > 0) return v;
  }
  const eid = row.entity_id;
  if (typeof eid === "string" && eid.length > 0 && /^[0-9a-f-]{36}$/i.test(eid)) {
    return eid;
  }
  return null;
}

function onTimeSlaPercent(
  rows: Array<{ state: string; dueAt: string | null; completedAt: string | null }>,
): number | null {
  const eligible = rows.filter((r) => r.dueAt && r.state === "completed" && r.completedAt);
  if (eligible.length === 0) return null;
  let ok = 0;
  for (const r of eligible) {
    const due = Date.parse(r.dueAt!);
    const done = Date.parse(r.completedAt!);
    if (!Number.isNaN(due) && !Number.isNaN(done) && done <= due) ok += 1;
  }
  return Math.round((ok / eligible.length) * 1000) / 10;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function engagementTierLabel(score: number): "High" | "Medium" | "Low" {
  if (score >= ENGAGEMENT_TIER_HIGH_MIN) return "High";
  if (score >= ENGAGEMENT_TIER_MEDIUM_MIN) return "Medium";
  return "Low";
}

/** Engagement 0–100 for cohort: portal-touch rate + normalized avg client response delay. */
function computeEngagementNumeric(
  viewedPct: number,
  avgClientResponseSeconds: number | null,
): number {
  const speedScore =
    avgClientResponseSeconds != null && Number.isFinite(avgClientResponseSeconds)
      ? Math.max(
          0,
          Math.min(
            100,
            100 -
              (avgClientResponseSeconds / CLIENT_RESPONSE_REFERENCE_SECONDS) * 100,
          ),
        )
      : ENGAGEMENT_SPEED_NEUTRAL;
  return ENGAGEMENT_VIEW_WEIGHT * viewedPct + ENGAGEMENT_RESPONSE_WEIGHT * speedScore;
}

function computeCohortClientReliability(
  rows: Array<{
    completionRate: number;
    rejectedCount: number;
    isOverdue: boolean;
    portalTouched: boolean;
  }>,
  avgClientResponseSeconds: number | null,
): ClientReliabilityCohort {
  const n = rows.length;
  const completionPct = rows.reduce((s, r) => s + r.completionRate, 0) / n;
  const rejectionRequestPct =
    (rows.filter((r) => r.rejectedCount > 0).length / n) * 100;
  const overduePct = (rows.filter((r) => r.isOverdue).length / n) * 100;
  const viewedPct = (rows.filter((r) => r.portalTouched).length / n) * 100;
  const engagementScore = computeEngagementNumeric(viewedPct, avgClientResponseSeconds);
  const engagementTier = engagementTierLabel(engagementScore);
  const w = CLIENT_RELIABILITY_WEIGHTS;
  const rejectionSignal = 100 - rejectionRequestPct;
  const overdueSignal = 100 - overduePct;
  const raw =
    w.completion * completionPct +
    w.rejectionFreeRequests * rejectionSignal +
    w.overdueFreeRequests * overdueSignal +
    w.engagement * engagementScore;
  const score = clamp(Math.round(raw), 0, 100);
  const hints: string[] = [];
  if (score < 75) {
    if (rejectionRequestPct >= HINT_REJECTION_PCT) hints.push("High rejection exposure");
    if (overduePct >= HINT_OVERDUE_PCT) hints.push("Elevated overdue rate");
    if (completionPct < HINT_COMPLETION_PCT) hints.push("Low average completion progress");
    if (engagementTier === "Low") hints.push("Low portal engagement or slow first action");
  }
  return {
    score,
    completionPct,
    rejectionRequestPct,
    overduePct,
    viewedPct,
    engagementScore,
    engagementTier,
    hints,
  };
}

/** Same weights as cohort, evaluated per request for segmentation/ranking/scatter coloring. */
function computeRowReliabilityScore(input: {
  completionRate: number;
  rejectedCount: number;
  isOverdue: boolean;
  state: string;
  portalTouched: boolean;
  clientResponseSeconds: number | null;
}): number {
  const w = CLIENT_RELIABILITY_WEIGHTS;
  const rejectionRow =
    input.rejectedCount === 0
      ? 100
      : Math.max(
          0,
          100 -
            Math.min(100, input.rejectedCount * RELIABILITY_ROW_REJECTION_UNIT_PENALTY),
        );
  const overdueRow = input.isOverdue ? 0 : 100;
  const viewedScore = input.portalTouched
    ? RELIABILITY_ROW_ENGAGEMENT_VIEW_TOUCHED
    : TERMINAL_STATES.has(input.state) ||
        input.state === "draft" ||
        input.state === "sent"
      ? RELIABILITY_ROW_ENGAGEMENT_VIEW_NEUTRAL
      : RELIABILITY_ROW_ENGAGEMENT_VIEW_COLD;
  const responseRow =
    input.clientResponseSeconds != null && Number.isFinite(input.clientResponseSeconds)
      ? Math.max(
          0,
          Math.min(
            100,
            100 -
              (input.clientResponseSeconds / CLIENT_RESPONSE_REFERENCE_SECONDS) * 100,
          ),
        )
      : input.portalTouched
        ? RELIABILITY_ROW_RESPONSE_FALLBACK_TOUCHED
        : RELIABILITY_ROW_RESPONSE_FALLBACK_COLD;
  const engagementRow =
    ENGAGEMENT_VIEW_WEIGHT * viewedScore + ENGAGEMENT_RESPONSE_WEIGHT * responseRow;
  const raw =
    w.completion * input.completionRate +
    w.rejectionFreeRequests * rejectionRow +
    w.overdueFreeRequests * overdueRow +
    w.engagement * engagementRow;
  return clamp(Math.round(raw), 0, 100);
}

/** Earliest upload timestamp visible on the request list payload (active file per doc, or `files` when loaded). */
function earliestUploadedIso(request: DocumentRequest): string | null {
  let bestMs: number | null = null;
  for (const doc of request.documents ?? []) {
    const files =
      doc.files && doc.files.length > 0 ? doc.files : doc.active_file ? [doc.active_file] : [];
    for (const f of files) {
      if (!f.uploaded_at) continue;
      const t = Date.parse(f.uploaded_at);
      if (!Number.isNaN(t) && (bestMs === null || t < bestMs)) bestMs = t;
    }
  }
  if (bestMs === null) return null;
  return new Date(bestMs).toISOString();
}

/** Invite (`sent_at`, else `created_at`) → first portal signal: earliest of viewed_at or first upload. */
function computeClientResponseSeconds(request: DocumentRequest): number | null {
  const anchorIso = request.sent_at ?? request.created_at;
  if (!anchorIso) return null;
  const anchorTs = Date.parse(anchorIso);
  if (Number.isNaN(anchorTs)) return null;
  let best: number | null = null;
  if (request.viewed_at) {
    const t = Date.parse(request.viewed_at);
    if (!Number.isNaN(t) && t >= anchorTs) best = t;
  }
  const uploadIso = earliestUploadedIso(request);
  if (uploadIso) {
    const t = Date.parse(uploadIso);
    if (!Number.isNaN(t) && t >= anchorTs) {
      best = best === null ? t : Math.min(best, t);
    }
  }
  if (best === null) return null;
  return Math.max(0, (best - anchorTs) / 1000);
}

/** Staff decision latency per document: portal viewed_at → approved_at / rejected_at (decided docs only). */
function collectStaffReviewSampleSeconds(request: DocumentRequest): number[] {
  const viewedIso = request.viewed_at;
  if (!viewedIso) return [];
  const viewedTs = Date.parse(viewedIso);
  if (Number.isNaN(viewedTs)) return [];
  const out: number[] = [];
  for (const doc of request.documents ?? []) {
    if (doc.status !== "approved" && doc.status !== "rejected") continue;
    const decisionIso = doc.status === "approved" ? doc.approved_at : doc.rejected_at;
    if (!decisionIso) continue;
    const decisionTs = Date.parse(decisionIso);
    if (Number.isNaN(decisionTs) || decisionTs < viewedTs) continue;
    out.push((decisionTs - viewedTs) / 1000);
  }
  return out;
}

function applicantRespondedAfterReminder(req: DocumentRequest, remindedAtMs: number): boolean {
  const viewedTs = req.viewed_at ? Date.parse(req.viewed_at) : Number.NaN;
  if (!Number.isNaN(viewedTs) && viewedTs >= remindedAtMs) return true;
  const uploadIso = earliestUploadedIso(req);
  if (uploadIso) {
    const u = Date.parse(uploadIso);
    if (!Number.isNaN(u) && u >= remindedAtMs) return true;
  }
  return false;
}

function csvEscape(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (text.includes(",") || text.includes('"') || text.includes("\n")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function buildCsv(headers: string[], rows: CsvValue[][]): string {
  const headerLine = headers.map(csvEscape).join(",");
  const body = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  return body ? `${headerLine}\n${body}` : `${headerLine}\n`;
}

function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatShortDate(value: Date): string {
  return value.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function AnalyticsPage() {
  const analyticsCaptureRef = React.useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const rawRange = searchParams.get("range");
  const range: DashboardRange =
    rawRange === "7d" || rawRange === "30d" || rawRange === "90d" || rawRange === "365d"
      ? rawRange
      : "30d";
  const rangeStart = React.useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - RANGE_TO_DAYS[range]);
    return d;
  }, [range]);
  const [tab, setTab] = React.useState<"workflow" | "client-team" | "risk">("workflow");
  const [teamFilter, setTeamFilter] = React.useState("All Teams");
  const [clientFilter, setClientFilter] = React.useState("All Clients");
  const [templateFilter, setTemplateFilter] = React.useState("All Templates");
  const [pipelineStageFilter, setPipelineStageFilter] = React.useState<string[]>([]);
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");

  const metrics = useRequestMetrics(range);
  const requestsAll = useRequestsAllInRange(range);
  const reminderAuditRows = useAuditLogsAllPagesForAction("request.reminder_sent");

  const updateRange = React.useCallback(
    (nextRange: DashboardRange) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("range", nextRange);
      router.replace(params.toString() ? `${pathname}?${params.toString()}` : pathname);
    },
    [pathname, router, searchParams],
  );

  const createdInPeriod = React.useMemo(
    () => sumByState(metrics.data?.by_state),
    [metrics.data?.by_state],
  );

  const metricsCompletionRate = React.useMemo(() => {
    const completed = metrics.data?.by_state?.completed ?? 0;
    if (createdInPeriod <= 0) return 0;
    return Math.round((completed / createdInPeriod) * 1000) / 10;
  }, [metrics.data?.by_state?.completed, createdInPeriod]);

  const periodDays = React.useMemo(() => {
    if (fromDate && toDate) {
      const a = new Date(`${fromDate}T00:00:00`).getTime();
      const b = new Date(`${toDate}T23:59:59`).getTime();
      if (!Number.isNaN(a) && !Number.isNaN(b) && b >= a) {
        return Math.max(1, Math.round((b - a) / 86_400_000) + 1);
      }
    }
    return metrics.data?.filter?.range_days ?? RANGE_TO_DAYS[range];
  }, [fromDate, toDate, metrics.data?.filter?.range_days, range]);

  const analyticsPeriodLabel = React.useMemo(() => {
    if (fromDate.trim() && toDate.trim()) {
      const a = new Date(`${fromDate}T00:00:00`);
      const b = new Date(`${toDate}T23:59:59`);
      if (
        !Number.isNaN(a.getTime()) &&
        !Number.isNaN(b.getTime()) &&
        b.getTime() >= a.getTime()
      ) {
        const fmt = new Intl.DateTimeFormat(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        return `${fmt.format(a)} – ${fmt.format(b)}`;
      }
    }
    return RANGE_OPTIONS.find((o) => o.value === range)?.label ?? `Last ${periodDays} days`;
  }, [fromDate, periodDays, range, toDate]);

  const reminderEffectiveness = React.useMemo(() => {
    const rows = (reminderAuditRows.data ?? []).filter((row) => {
      const createdAt = row.created_at ? Date.parse(row.created_at) : Number.NaN;
      return !Number.isNaN(createdAt) && createdAt >= rangeStart.getTime();
    });
    if (rows.length === 0) {
      return { rate: 0, responded: 0, total: 0 };
    }
    const requestByUuid = new Map((requestsAll.data ?? []).map((r) => [r.id, r] as const));
    let responded = 0;
    for (const row of rows) {
      const uuid = requestUuidFromAuditRow(row);
      if (!uuid) continue;
      const remindedAt = row.created_at ? Date.parse(row.created_at) : Number.NaN;
      const req = requestByUuid.get(uuid);
      if (!Number.isNaN(remindedAt) && req && applicantRespondedAfterReminder(req, remindedAt)) {
        responded += 1;
      }
    }
    const rate = rows.length > 0 ? Math.round((responded / rows.length) * 100) : 0;
    return { rate, responded, total: rows.length };
  }, [rangeStart, reminderAuditRows.data, requestsAll.data]);

  const requestRows = React.useMemo(() => {
    return (requestsAll.data ?? []).map((request) => {
      const team = request.assigned_broker?.name?.trim() || "Unassigned";
      const templateId = request.template_id ?? "";
      const templateNameRaw = request.template_name?.trim() || "General";
      const clientName = request.primary_applicant.name?.trim() || "Unknown applicant";
      const clientResponseSeconds = computeClientResponseSeconds(request);
      const staffSamples = collectStaffReviewSampleSeconds(request);
      const staffReviewSecondsSum = staffSamples.reduce((a, b) => a + b, 0);
      const staffReviewSampleCount = staffSamples.length;
      const staffReviewHoursAvg =
        staffReviewSampleCount > 0 ? staffReviewSecondsSum / staffReviewSampleCount / 3600 : null;
      const clientResponseHours =
        clientResponseSeconds != null ? clientResponseSeconds / 3600 : null;
      const firstUploadedAt = earliestUploadedIso(request);
      const portalTouched = Boolean(request.viewed_at || firstUploadedAt);
      const approved = (request.documents ?? []).filter((doc) => doc.status === "approved").length;
      const rejected = (request.documents ?? []).filter((doc) => doc.status === "rejected").length;
      const submitted = (request.documents ?? []).filter((doc) =>
        ["submitted", "approved", "rejected"].includes(doc.status),
      ).length;
      const completionRate = request.progress?.required_percent ?? request.progress?.percent ?? 0;
      const missingRequired = request.progress?.missing_required ?? 0;
      const approvalRate =
        approved + rejected > 0
          ? Math.round((approved / (approved + rejected)) * 1000) / 10
          : null;
      const reliabilityScore = computeRowReliabilityScore({
        completionRate,
        rejectedCount: rejected,
        isOverdue: request.is_overdue,
        state: request.state.value,
        portalTouched,
        clientResponseSeconds,
      });

      return {
        id: request.id,
        reference: request.reference,
        createdAt: request.created_at,
        sentAt: request.sent_at ?? null,
        firstUploadedAt,
        updatedAt: request.updated_at,
        completedAt: request.completed_at,
        dueAt: request.due_at,
        isOverdue: request.is_overdue,
        state: request.state.value,
        clientName,
        team,
        templateId,
        templateName: templateNameRaw,
        portalTouched,
        clientResponseSeconds,
        clientResponseHours,
        staffReviewSecondsSum,
        staffReviewSampleCount,
        staffReviewHoursAvg,
        completionRate: Number(completionRate.toFixed(1)),
        reliabilityScore,
        approvalRate,
        requestsHandled: Math.max(1, submitted),
        approvedCount: approved,
        reviewedDecisionCount: approved + rejected,
        rejectedCount: rejected,
        missingRequired,
      };
    });
  }, [requestsAll.data]);

  const clientOptions = React.useMemo(
    () => ["All Clients", ...Array.from(new Set(requestRows.map((row) => row.clientName)))],
    [requestRows],
  );
  const templateOptions = React.useMemo(
    () => ["All Templates", ...Array.from(new Set(requestRows.map((row) => row.templateName))).sort()],
    [requestRows],
  );

  const teamOptions = React.useMemo(
    () => ["All Teams", ...Array.from(new Set(requestRows.map((row) => row.team))).sort()],
    [requestRows],
  );

  const effectiveTeamFilter = teamOptions.includes(teamFilter) ? teamFilter : "All Teams";
  const effectiveClientFilter = clientOptions.includes(clientFilter) ? clientFilter : "All Clients";
  const effectiveTemplateFilter = templateOptions.includes(templateFilter)
    ? templateFilter
    : "All Templates";

  const togglePipelineStageFilter = React.useCallback((key: string) => {
    setPipelineStageFilter((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }, []);

  const analyticsScopedRows = React.useMemo(() => {
    const fromTs = fromDate ? Date.parse(`${fromDate}T00:00:00`) : Number.NaN;
    const toTs = toDate ? Date.parse(`${toDate}T23:59:59`) : Number.NaN;
    return requestRows.filter((row) => {
      if (effectiveTeamFilter !== "All Teams" && row.team !== effectiveTeamFilter) return false;
      if (effectiveClientFilter !== "All Clients" && row.clientName !== effectiveClientFilter)
        return false;
      if (
        effectiveTemplateFilter !== "All Templates" &&
        row.templateName !== effectiveTemplateFilter
      )
        return false;
      if (row.createdAt) {
        const created = Date.parse(row.createdAt);
        if (!Number.isNaN(fromTs) && !Number.isNaN(created) && created < fromTs) return false;
        if (!Number.isNaN(toTs) && !Number.isNaN(created) && created > toTs) return false;
      }
      return true;
    });
  }, [
    requestRows,
    effectiveTeamFilter,
    effectiveClientFilter,
    effectiveTemplateFilter,
    fromDate,
    toDate,
  ]);

  const filteredRows = React.useMemo(() => {
    if (pipelineStageFilter.length === 0) return analyticsScopedRows;
    const allowed = new Set(pipelineStageFilter);
    return analyticsScopedRows.filter((row) => allowed.has(row.state));
  }, [analyticsScopedRows, pipelineStageFilter]);

  const hasPipelineStageFilter = pipelineStageFilter.length > 0;
  const hasAnalyticsFilters =
    effectiveTeamFilter !== "All Teams" ||
    effectiveClientFilter !== "All Clients" ||
    effectiveTemplateFilter !== "All Templates" ||
    Boolean(fromDate.trim()) ||
    Boolean(toDate.trim()) ||
    hasPipelineStageFilter;

  const filteredRequestIds = React.useMemo(
    () => new Set(filteredRows.map((r) => r.id)),
    [filteredRows],
  );

  const filteredRequestsPayload = React.useMemo(
    () => (requestsAll.data ?? []).filter((r) => filteredRequestIds.has(r.id)),
    [filteredRequestIds, requestsAll.data],
  );

  const submissionApprovalStats = React.useMemo(() => {
    let approved = 0;
    let submittedOnly = 0;
    for (const req of filteredRequestsPayload) {
      for (const doc of req.documents ?? []) {
        if (doc.status === "approved") approved += 1;
        if (doc.status === "submitted") submittedOnly += 1;
      }
    }
    const denom = approved + submittedOnly;
    if (denom === 0) return null;
    return {
      approved,
      submitted: submittedOnly,
      rate: Math.round((approved / denom) * 1000) / 10,
    };
  }, [filteredRequestsPayload]);

  const filteredCreatedCount = filteredRows.length;
  const filteredCompletedCount = filteredRows.filter((row) => row.state === "completed").length;
  const filteredCompletionRate =
    filteredCreatedCount > 0
      ? Math.round((filteredCompletedCount / filteredCreatedCount) * 1000) / 10
      : 0;

  const completedRequestsCount = hasAnalyticsFilters
    ? filteredCompletedCount
    : (metrics.data?.completed_this_month ?? 0);

  const requestsCompletedDetail = React.useMemo(
    () =>
      formatRequestsCompletedDetail(completedRequestsCount, periodDays, analyticsPeriodLabel),
    [analyticsPeriodLabel, completedRequestsCount, periodDays],
  );

  const workflowCompletionRate = hasAnalyticsFilters ? filteredCompletionRate : metricsCompletionRate;

  const filteredAvgSecondsToComplete = React.useMemo(() => {
    const durations: number[] = [];
    for (const row of filteredRows) {
      if (row.state !== "completed" || !row.createdAt || !row.completedAt) continue;
      const a = Date.parse(row.createdAt);
      const b = Date.parse(row.completedAt);
      if (!Number.isNaN(a) && !Number.isNaN(b) && b >= a) {
        durations.push((b - a) / 1000);
      }
    }
    if (durations.length === 0) return null;
    return Math.round(durations.reduce((s, n) => s + n, 0) / durations.length);
  }, [filteredRows]);

  const filteredAvgSecondsToFirstUpload = React.useMemo(() => {
    const durations: number[] = [];
    for (const row of filteredRows) {
      const anchorIso = row.sentAt ?? row.createdAt;
      if (!anchorIso || !row.firstUploadedAt) continue;
      const a = Date.parse(anchorIso);
      const u = Date.parse(row.firstUploadedAt);
      if (!Number.isNaN(a) && !Number.isNaN(u) && u >= a) {
        durations.push((u - a) / 1000);
      }
    }
    if (durations.length === 0) return null;
    return Math.round(durations.reduce((s, n) => s + n, 0) / durations.length);
  }, [filteredRows]);

  const avgFullCycleDisplay = formatDurationSeconds(
    hasAnalyticsFilters ? filteredAvgSecondsToComplete : metrics.data?.avg_seconds_to_complete ?? null,
  );
  const avgFirstUploadDisplay = formatDurationSeconds(
    hasAnalyticsFilters
      ? filteredAvgSecondsToFirstUpload
      : metrics.data?.avg_seconds_to_first_upload ?? null,
  );

  const documentsPendingTotal = React.useMemo(() => {
    const rows = hasAnalyticsFilters ? filteredRows : requestRows;
    return rows.reduce((sum, row) => {
      if (TERMINAL_STATES.has(row.state)) return sum;
      return sum + row.missingRequired;
    }, 0);
  }, [filteredRows, hasAnalyticsFilters, requestRows]);

  const documentsPendingDetail = hasAnalyticsFilters
    ? "Required items not yet approved — filtered active requests only."
    : "Required items not yet approved — active requests in this period.";

  const slaPercentFiltered = onTimeSlaPercent(filteredRows);
  const slaDisplay =
    slaPercentFiltered != null ? `${slaPercentFiltered}%` : "—";

  const documentDecisionApprovalStats = React.useMemo(() => {
    let approved = 0;
    let rejected = 0;
    for (const row of filteredRows) {
      approved += row.approvedCount;
      rejected += row.rejectedCount;
    }
    const denom = approved + rejected;
    if (denom === 0) return null;
    return {
      approved,
      rejected,
      rate: Math.round((approved / denom) * 1000) / 10,
    };
  }, [filteredRows]);

  const clientResponseSamples = filteredRows
    .map((r) => r.clientResponseSeconds)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const avgClientResponseSeconds =
    clientResponseSamples.length > 0
      ? clientResponseSamples.reduce((a, b) => a + b, 0) / clientResponseSamples.length
      : null;

  let staffReviewSecondsTotal = 0;
  let staffReviewSampleCountTotal = 0;
  for (const row of filteredRows) {
    staffReviewSecondsTotal += row.staffReviewSecondsSum;
    staffReviewSampleCountTotal += row.staffReviewSampleCount;
  }
  const avgStaffReviewSeconds =
    staffReviewSampleCountTotal > 0 ? staffReviewSecondsTotal / staffReviewSampleCountTotal : null;

  const clientReliabilityCohort = React.useMemo(() => {
    if (filteredRows.length < CLIENT_RELIABILITY_MIN_SAMPLE) return null;
    return computeCohortClientReliability(
      filteredRows.map((r) => ({
        completionRate: r.completionRate,
        rejectedCount: r.rejectedCount,
        isOverdue: r.isOverdue,
        portalTouched: r.portalTouched,
      })),
      avgClientResponseSeconds,
    );
  }, [filteredRows, avgClientResponseSeconds]);

  const highRisk = filteredRows.filter((row) => row.reliabilityScore < 70).length;
  const moderateRisk = filteredRows.filter(
    (row) => row.reliabilityScore >= 70 && row.reliabilityScore < 85,
  ).length;
  const reliable = filteredRows.filter((row) => row.reliabilityScore >= 85).length;

  const riskScopeRows = hasAnalyticsFilters ? filteredRows : requestRows;
  const overdueNonTerminalCount = riskScopeRows.filter((row) => row.isOverdue).length;
  const atRiskKpi = overdueNonTerminalCount;
  const overdueCases = overdueNonTerminalCount;

  const completedInFilter = filteredRows.filter((row) => row.state === "completed").length;
  const completedWithRejections = filteredRows.filter(
    (row) => row.state === "completed" && row.rejectedCount > 0,
  ).length;
  const rejectionRateAmongCompleted =
    completedInFilter > 0
      ? Math.round((completedWithRejections / completedInFilter) * 1000) / 10
      : null;

  const templateComparisonData = React.useMemo(() => {
    const grouped = new Map<
      string,
      {
        templateLabel: string;
        completedDaysTotal: number;
        completedCount: number;
        rejected: number;
        reviewed: number;
      }
    >();
    for (const row of filteredRows) {
      const key = row.templateId !== "" ? row.templateId : `name:${row.templateName}`;
      const bucket = grouped.get(key) ?? {
        templateLabel: row.templateName,
        completedDaysTotal: 0,
        completedCount: 0,
        rejected: 0,
        reviewed: 0,
      };
      bucket.templateLabel = row.templateName;
      const createdTs = row.createdAt ? Date.parse(row.createdAt) : Number.NaN;
      const completedTs = row.completedAt ? Date.parse(row.completedAt) : Number.NaN;
      if (!Number.isNaN(createdTs) && !Number.isNaN(completedTs) && completedTs >= createdTs) {
        bucket.completedDaysTotal += (completedTs - createdTs) / (1000 * 60 * 60 * 24);
        bucket.completedCount += 1;
      }
      bucket.rejected += row.rejectedCount;
      bucket.reviewed += row.reviewedDecisionCount;
      grouped.set(key, bucket);
    }
    const candidates: Array<{ template: string; avgCompletionDays: number; rejectionRate: number }> = [];
    for (const [, value] of grouped.entries()) {
      if (value.completedCount <= 0 && value.reviewed <= 0) continue;
      candidates.push({
        template: value.templateLabel,
        avgCompletionDays:
          value.completedCount > 0
            ? Number((value.completedDaysTotal / value.completedCount).toFixed(1))
            : 0,
        rejectionRate:
          value.reviewed > 0 ? Number(((value.rejected / value.reviewed) * 100).toFixed(1)) : 0,
      });
    }
    return candidates.sort((a, b) => b.rejectionRate - a.rejectionRate).slice(0, 6);
  }, [filteredRows]);

  const funnelStages = React.useMemo(() => {
    const byState = aggregateStatesFromRows(filteredRows);
    const totalForShare = sumByState(byState);
    const maxCount = Math.max(1, ...STATUS_ORDER.map(({ key }) => Number(byState[key] ?? 0)));
    return STATUS_ORDER.map(({ key, label }) => {
      const count = Number(byState[key] ?? 0);
      return {
        key,
        stage: label,
        count,
        share:
          totalForShare > 0 ? Math.round((count / totalForShare) * 1000) / 10 : 0,
        ratio: Math.round((count / maxCount) * 1000) / 10,
      };
    });
  }, [filteredRows]);

  const pipelineDonut = React.useMemo(
    () => computePipelineDonut(aggregateStatesFromRows(analyticsScopedRows)),
    [analyticsScopedRows],
  );

  function localDayKey(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  const completionTrendPoints = React.useMemo(() => {
    const end = toDate ? new Date(`${toDate}T23:59:59`) : new Date();
    let start: Date;
    if (fromDate && toDate) {
      start = new Date(`${fromDate}T00:00:00`);
    } else {
      start = new Date(end.getTime());
      start.setDate(start.getDate() - (Math.min(periodDays, 120) - 1));
      start.setHours(0, 0, 0, 0);
    }

    const completionsByDay = new Map<string, number>();
    for (const row of filteredRows) {
      if (row.state !== "completed" || !row.completedAt) continue;
      const ct = Date.parse(row.completedAt);
      if (Number.isNaN(ct)) continue;
      const day = new Date(ct);
      day.setHours(0, 0, 0, 0);
      const key = localDayKey(day);
      completionsByDay.set(key, (completionsByDay.get(key) ?? 0) + 1);
    }

    const points: Array<{ label: string; completed: number; dateFull: string }> = [];
    for (let d = new Date(start); d.getTime() <= end.getTime(); d.setDate(d.getDate() + 1)) {
      const key = localDayKey(d);
      const dayDate = new Date(d);
      points.push({
        label: formatShortDate(dayDate),
        completed: completionsByDay.get(key) ?? 0,
        dateFull: dayDate.toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
      });
    }
    return points.length > 0
      ? points
      : [
          {
            label: formatShortDate(end),
            completed: 0,
            dateFull: end.toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
          },
        ];
  }, [filteredRows, fromDate, toDate, periodDays]);

  const completionTrendSubtitle = React.useMemo(() => {
    if (fromDate.trim() && toDate.trim()) {
      const a = new Date(`${fromDate}T00:00:00`);
      const b = new Date(`${toDate}T23:59:59`);
      if (
        !Number.isNaN(a.getTime()) &&
        !Number.isNaN(b.getTime()) &&
        b.getTime() >= a.getTime()
      ) {
        return `${analyticsPeriodLabel} · ending ${b.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
      }
    }
    const n = completionTrendPoints.length;
    return n > 0 ? `Last ${n} days (ending today)` : "Last 30 days (ending today)";
  }, [analyticsPeriodLabel, completionTrendPoints.length, fromDate, toDate]);

  const scatterMaxX = React.useMemo(() => {
    const xs = filteredRows
      .map((row) => row.clientResponseHours)
      .filter((v): v is number => v != null && Number.isFinite(v));
    return Math.max(24, ...xs, 1) * 1.08;
  }, [filteredRows]);

  const scatterPoints = filteredRows
    .filter((row) => row.clientResponseHours != null)
    .slice(0, 48)
    .map((row) => ({
      x: row.clientResponseHours ?? 0,
      y: row.completionRate,
      risk: row.reliabilityScore >= 85 ? "Reliable" : row.reliabilityScore >= 70 ? "Moderate" : "High Risk",
    }));

  const revisionTrendValues = React.useMemo(() => {
    const bucket = new Map<number, number>();
    for (const row of filteredRows) {
      if (row.rejectedCount <= 0) continue;
      const raw = row.updatedAt ? Date.parse(row.updatedAt) : row.completedAt ? Date.parse(row.completedAt) : Number.NaN;
      if (Number.isNaN(raw)) continue;
      const wk = Math.floor(raw / (7 * 86_400_000));
      bucket.set(wk, (bucket.get(wk) ?? 0) + row.rejectedCount);
    }
    const sorted = [...bucket.entries()].sort((a, b) => a[0] - b[0]).slice(-10);
    return sorted.map(([, v]) => v);
  }, [filteredRows]);

  const rankingRows = [...filteredRows]
    .sort((a, b) => b.reliabilityScore - a.reliabilityScore)
    .slice(0, 6);

  const teamLeaderboard = React.useMemo(() => {
    const grouped = new Map<
      string,
      {
        handled: number;
        reviewSecondsSum: number;
        reviewSamples: number;
        approvedDocs: number;
        rejectedDocs: number;
        count: number;
      }
    >();
    for (const row of filteredRows) {
      const bucket = grouped.get(row.team) ?? {
        handled: 0,
        reviewSecondsSum: 0,
        reviewSamples: 0,
        approvedDocs: 0,
        rejectedDocs: 0,
        count: 0,
      };
      bucket.handled += row.requestsHandled;
      bucket.count += 1;
      bucket.reviewSecondsSum += row.staffReviewSecondsSum;
      bucket.reviewSamples += row.staffReviewSampleCount;
      bucket.approvedDocs += row.approvedCount;
      bucket.rejectedDocs += row.rejectedCount;
      grouped.set(row.team, bucket);
    }
    return Array.from(grouped.entries())
      .map(([teamName, value]) => {
        const decided = value.approvedDocs + value.rejectedDocs;
        return {
          teamName,
          handled: value.handled,
          avgReviewSeconds:
            value.reviewSamples > 0 ? value.reviewSecondsSum / value.reviewSamples : null,
          approvalRatePercent:
            decided > 0 ? Math.round((value.approvedDocs / decided) * 1000) / 10 : null,
        };
      })
      .sort((a, b) => b.handled - a.handled);
  }, [filteredRows]);

  const optimizationRecommendations = React.useMemo(() => {
    const lines: string[] = [];
    if (overdueCases > 0) {
      lines.push(
        `${overdueCases} request${overdueCases === 1 ? "" : "s"} ${overdueCases === 1 ? "is" : "are"} past due with an open workflow — prioritize follow-up.`,
      );
    }
    const slowClientSeconds = 72 * 3600;
    if (
      avgClientResponseSeconds != null &&
      avgClientResponseSeconds >= slowClientSeconds &&
      clientResponseSamples.length >= 3
    ) {
      lines.push(
        "Average client response time is elevated — send reminders earlier or reduce friction before the first portal action.",
      );
    }
    if (
      documentDecisionApprovalStats != null &&
      documentDecisionApprovalStats.approved + documentDecisionApprovalStats.rejected >= 8 &&
      documentDecisionApprovalStats.rate < 72
    ) {
      lines.push(
        "A high share of staff-reviewed documents are rejected — audit templates and rejection reasons for clarity.",
      );
    }
    if (
      submissionApprovalStats != null &&
      submissionApprovalStats.approved + submissionApprovalStats.submitted >= 8 &&
      submissionApprovalStats.rate < 78
    ) {
      lines.push(
        "Many submitted files still await a final approval decision — tighten review turnaround or clarify upload expectations.",
      );
    }
    if (reminderEffectiveness.total >= 5 && reminderEffectiveness.rate < 35) {
      lines.push(
        "Reminder effectiveness is low — verify contact channels and portal access after reminders are sent.",
      );
    }
    if (lines.length === 0) {
      lines.push(
        "No strong optimization signals in this filter — continue monitoring overdue volume, rejections, and reminder outcomes.",
      );
    }
    return lines;
  }, [
    overdueCases,
    avgClientResponseSeconds,
    clientResponseSamples.length,
    documentDecisionApprovalStats,
    submissionApprovalStats,
    reminderEffectiveness.total,
    reminderEffectiveness.rate,
  ]);

  const exportPayload = React.useMemo(() => {
    if (tab === "workflow") {
      return {
        filename: "admin-workflow-intelligence",
        headers: [
          "stage",
          "count",
          "percent_of_total",
          "bar_percent_vs_peak_stage",
          "range",
          "team",
          "client",
          "template",
          "pipeline_stages_filter",
        ],
        rows: funnelStages.map((row) => [
          row.stage,
          row.count,
          row.share,
          row.ratio,
          range,
          effectiveTeamFilter,
          effectiveClientFilter,
          effectiveTemplateFilter,
          pipelineStageFilter.length > 0 ? pipelineStageFilter.slice().sort().join("|") : "all",
        ]),
      };
    }
    if (tab === "client-team") {
      return {
        filename: "admin-client-team-analytics",
        headers: [
          "request_ref",
          "client",
          "team",
          "template",
          "reliability_score",
          "completion_rate_percent",
          "avg_response_hours_invite_to_first_action",
          "avg_staff_review_hours_per_decided_doc",
          "approval_rate_percent_reviewed_docs",
        ],
        rows: filteredRows.map((row) => [
          row.reference,
          row.clientName,
          row.team,
          row.templateName,
          row.reliabilityScore,
          row.completionRate,
          row.clientResponseHours ?? "",
          row.staffReviewHoursAvg ?? "",
          row.approvalRate ?? "",
        ]),
      };
    }
    return {
      filename: "admin-risk-optimization",
      headers: [
        "request_ref",
        "client",
        "risk",
        "is_overdue",
        "rejected_documents",
        "response_hours",
        "completion_rate_percent",
      ],
      rows: filteredRows.map((row) => [
        row.reference,
        row.clientName,
        row.reliabilityScore >= 85 ? "Reliable" : row.reliabilityScore >= 70 ? "Moderate" : "High Risk",
        row.isOverdue ? "yes" : "no",
        row.rejectedCount,
        row.clientResponseHours ?? "",
        row.completionRate,
      ]),
    };
  }, [
    tab,
    funnelStages,
    range,
    effectiveTeamFilter,
    effectiveClientFilter,
    effectiveTemplateFilter,
    filteredRows,
    pipelineStageFilter,
  ]);

  const handleCsvExport = React.useCallback(() => {
    const csv = buildCsv(exportPayload.headers, exportPayload.rows);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    downloadCsv(`${exportPayload.filename}-${stamp}.csv`, csv);
  }, [exportPayload]);

  const [visualExportBusy, setVisualExportBusy] = React.useState(false);

  const handleVisualPdfExport = React.useCallback(async () => {
    const root = analyticsCaptureRef.current;
    if (!root) {
      toast.error("Nothing to export.");
      return;
    }
    setVisualExportBusy(true);
    try {
      await downloadAnalyticsPdf(root, `analytics-${tab}-${range}`);
      toast.success("PDF downloaded.");
    } catch (error) {
      console.error(error);
      toast.error("PDF export failed. Close overlays and try again.");
    } finally {
      setVisualExportBusy(false);
    }
  }, [tab, range]);

  const handleVisualPptxExport = React.useCallback(async () => {
    const root = analyticsCaptureRef.current;
    if (!root) {
      toast.error("Nothing to export.");
      return;
    }
    setVisualExportBusy(true);
    try {
      await downloadAnalyticsPptx(root, `analytics-${tab}-${range}`);
      toast.success("PowerPoint downloaded.");
    } catch (error) {
      console.error(error);
      toast.error("PowerPoint export failed. Close overlays and try again.");
    } finally {
      setVisualExportBusy(false);
    }
  }, [tab, range]);

  return (
    <div ref={analyticsCaptureRef} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Analytics Command Center</h1>
          <p className="text-muted-foreground text-sm">
            Operational intelligence for request workflow management.
          </p>
        </div>
        <div data-analytics-export-ignore className="flex items-center gap-2">
          <Badge variant="info">Live Data</Badge>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" type="button" disabled={visualExportBusy}>
                {visualExportBusy ? (
                  <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
                ) : (
                  <Download className="mr-2 size-4" aria-hidden />
                )}
                Export
                <ChevronDown className="ml-2 size-4 opacity-70" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem
                disabled={exportPayload.rows.length === 0 || visualExportBusy}
                onSelect={(event) => {
                  event.preventDefault();
                  handleCsvExport();
                }}
              >
                CSV spreadsheet
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={visualExportBusy}
                onSelect={(event) => {
                  event.preventDefault();
                  void handleVisualPdfExport();
                }}
              >
                PDF (matches screen)
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={visualExportBusy}
                onSelect={(event) => {
                  event.preventDefault();
                  void handleVisualPptxExport();
                }}
              >
                PowerPoint (.pptx, matches screen)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" onClick={() => window.location.reload()}>
            <RefreshCcw className="mr-2 size-4" />
            Refresh
          </Button>
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(next) => {
          setPipelineStageFilter([]);
          setTab(next as typeof tab);
        }}
      >
        <TabsList className="inline-flex h-auto w-fit justify-start gap-2 rounded-lg border border-slate-200 bg-white py-[0.5cm] pl-2 pr-[0.8cm] shadow-sm">
          <TabsTrigger
            value="workflow"
            className={`rounded-md px-5 py-[0.35cm] text-base font-semibold transition ${
              tab === "workflow"
                ? "bg-brand-gradient text-white shadow-md"
                : "text-slate-600"
            }`}
          >
            <GitBranch className="mr-2 size-4" />
            Workflow Intelligence
          </TabsTrigger>
          <TabsTrigger
            value="client-team"
            className={`rounded-md px-5 py-[0.35cm] text-base font-semibold transition ${
              tab === "client-team"
                ? "bg-brand-gradient text-white shadow-md"
                : "text-slate-600"
            }`}
          >
            <Users className="mr-2 size-4" />
            Client & Team
          </TabsTrigger>
          <TabsTrigger
            value="risk"
            className={`rounded-md px-5 py-[0.35cm] text-base font-semibold transition ${
              tab === "risk"
                ? "bg-brand-gradient text-white shadow-md"
                : "text-slate-600"
            }`}
          >
            <ShieldCheck className="mr-2 size-4" />
            Risk & Optimization
            {highRisk > 0 ? (
              <span className="ml-2 inline-flex size-6 items-center justify-center rounded-md bg-red-500 text-xs text-white">
                {highRisk}
              </span>
            ) : null}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <Card className="rounded-lg">
        <CardContent className="grid gap-3 py-4 md:grid-cols-3 xl:grid-cols-6">
          <div>
            <p className="text-muted-foreground mb-1 text-xs">Period</p>
            <Select value={range} onValueChange={(value) => updateRange(value as DashboardRange)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {RANGE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-muted-foreground mb-1 text-xs">From</p>
            <Input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
          </div>
          <div>
            <p className="text-muted-foreground mb-1 text-xs">To</p>
            <Input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
          </div>
          <div>
            <p className="text-muted-foreground mb-1 text-xs">Team</p>
            <Select value={effectiveTeamFilter} onValueChange={setTeamFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {teamOptions.map((option) => (
                  <SelectItem key={option} value={option}>{option}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-muted-foreground mb-1 text-xs">Client</p>
            <Select value={effectiveClientFilter} onValueChange={setClientFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {clientOptions.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-muted-foreground mb-1 text-xs">Template</p>
            <Select value={effectiveTemplateFilter} onValueChange={setTemplateFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {templateOptions.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {tab === "workflow" ? (
        <div className="space-y-4">
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
            <MetricCard
              title="Avg. full cycle"
              value={avgFullCycleDisplay}
              detail={
                hasAnalyticsFilters
                  ? "Completed requests: created → fully approved (completed)"
                  : "Mean time until staff marks the request completed"
              }
              tone="violet"
              icon={<AlarmClock className="size-4" />}
            />
            <MetricCard
              title="Avg. client upload"
              value={avgFirstUploadDisplay}
              detail={
                hasAnalyticsFilters
                  ? "Invite → earliest visible file time (see list payload)"
                  : "Invite (sent) → first uploaded file on the request"
              }
              tone="blue"
              icon={<Upload className="size-4" />}
            />
            <MetricCard
              title="Requests Completed"
              value={String(completedRequestsCount)}
              detail={requestsCompletedDetail}
              tone="green"
              icon={<Activity className="size-4" />}
            />
            <MetricCard
              title="Completion Rate"
              value={`${workflowCompletionRate}%`}
              detail={
                hasAnalyticsFilters
                  ? "Completed ÷ filtered requests"
                  : "Completed ÷ requests created in period"
              }
              tone="brand"
              icon={<ShieldCheck className="size-4" />}
            />
            <MetricCard
              title="On-time completion"
              value={slaDisplay}
              detail="Among completed with a due date"
              tone="blue"
              icon={<Gauge className="size-4" />}
            />
            <MetricCard
              title="Documents pending"
              value={String(documentsPendingTotal)}
              detail={documentsPendingDetail}
              tone="orange"
              icon={<ClipboardList className="size-4" />}
            />
          </section>

          <section className="grid gap-4 lg:grid-cols-[1fr_2fr]">
            <Card className="rounded-lg border-transparent bg-[linear-gradient(135deg,rgba(56,189,248,0.12),rgba(99,102,241,0.14))] text-slate-900">
              <CardHeader>
                <CardTitle className="text-base">Pipeline by current state</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <PipelineByStateDonut
                  total={pipelineDonut.total}
                  rows={pipelineDonut.rows}
                  arcs={pipelineDonut.arcs}
                  selectedStages={pipelineStageFilter}
                  onToggleStage={togglePipelineStageFilter}
                />
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle className="text-base">Completions by day</CardTitle>
                <p className="text-muted-foreground text-sm font-normal">{completionTrendSubtitle}</p>
              </CardHeader>
              <CardContent>
                <CompletionTrendChart points={completionTrendPoints} />
              </CardContent>
            </Card>
          </section>

          <Card className="rounded-lg">
            <CardHeader><CardTitle className="text-base">Workflow Breakdown</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-2 text-left">Stage</th>
                    <th className="py-2 text-left">Requests</th>
                    <th className="py-2 text-left">% of period volume</th>
                    <th className="py-2 text-left">Bar scale (% of largest stage)</th>
                  </tr>
                </thead>
                <tbody>
                  {funnelStages.map((row) => (
                    <tr key={`stage-${row.stage}`} className="border-t">
                      <td className="py-2">{row.stage}</td>
                      <td>{row.count}</td>
                      <td>{row.share.toFixed(1)}%</td>
                      <td>{row.ratio.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === "client-team" ? (
        <div className="space-y-4">
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <MetricCard
              title="Avg. Client Response Time"
              value={
                avgClientResponseSeconds != null
                  ? formatAdaptiveAnalyticsDuration(avgClientResponseSeconds)
                  : "—"
              }
              detail={
                clientResponseSamples.length > 0
                  ? `Invite → first portal view or upload · ${clientResponseSamples.length} request${clientResponseSamples.length === 1 ? "" : "s"}`
                  : "No qualifying timestamps in this filter"
              }
              tone="orange"
              icon={<AlarmClock className="size-4" />}
            />
            <MetricCard
              title="Client Reliability Score"
              value={
                filteredRows.length < CLIENT_RELIABILITY_MIN_SAMPLE
                  ? "—"
                  : clientReliabilityCohort != null
                    ? String(clientReliabilityCohort.score)
                    : "—"
              }
              richDetail={
                filteredRows.length < CLIENT_RELIABILITY_MIN_SAMPLE ? (
                  <p className="mt-2 text-xs leading-snug text-white/88">
                    Not enough data to calculate reliability — need at least {CLIENT_RELIABILITY_MIN_SAMPLE}{" "}
                    requests in this view.
                  </p>
                ) : clientReliabilityCohort ? (
                  <ClientReliabilityBreakdown cohort={clientReliabilityCohort} />
                ) : null
              }
              tone="green"
              icon={<ShieldCheck className="size-4" />}
            />
            <MetricCard
              title="Avg. Staff Review Time"
              value={
                avgStaffReviewSeconds != null
                  ? formatAdaptiveAnalyticsDuration(avgStaffReviewSeconds)
                  : "—"
              }
              detail={
                staffReviewSampleCountTotal > 0
                  ? `Portal viewed → document approved/rejected · ${staffReviewSampleCountTotal} decided document${staffReviewSampleCountTotal === 1 ? "" : "s"}`
                  : "No staff decisions after view in this filter"
              }
              tone="blue"
              icon={<Activity className="size-4" />}
            />
            <MetricCard
              title="Document approval rate"
              value={
                documentDecisionApprovalStats != null
                  ? `${documentDecisionApprovalStats.rate}%`
                  : "No reviewed documents"
              }
              detail={
                documentDecisionApprovalStats != null
                  ? `Approved ÷ (approved + rejected) · ${documentDecisionApprovalStats.approved + documentDecisionApprovalStats.rejected} decided docs`
                  : "No documents reached approved or rejected in this filter"
              }
              tone="violet"
              icon={<Gauge className="size-4" />}
            />
            <MetricCard
              title="Reminder effectiveness"
              value={
                reminderEffectiveness.total > 0
                  ? `${reminderEffectiveness.rate}%`
                  : "No reminders sent"
              }
              delta={
                reminderEffectiveness.total > 0
                  ? `${reminderEffectiveness.responded}/${reminderEffectiveness.total} responded after reminder`
                  : null
              }
              detail="Audit reminder vs later portal view or upload"
              tone="brand"
              icon={<BellRing className="size-4" />}
            />
          </section>

          <section className="grid gap-4 lg:grid-cols-[1fr_2fr]">
            <Card className="rounded-lg">
              <CardHeader><CardTitle className="text-base">Client Segmentation</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <ClientSegmentationDonut
                  reliable={reliable}
                  moderate={moderateRisk}
                  highRisk={highRisk}
                />
              </CardContent>
            </Card>
            <Card className="rounded-lg">
              <CardHeader><CardTitle className="text-base">Responsiveness vs. Completion Rate</CardTitle></CardHeader>
              <CardContent>
                {scatterPoints.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    Needs invite→first portal view or upload time (hours on X axis vs completion %).
                  </p>
                ) : (
                  <ScatterChart points={scatterPoints} maxX={scatterMaxX} />
                )}
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader><CardTitle className="text-base">Client Ranking</CardTitle></CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead className="text-muted-foreground">
                    <tr><th className="py-2 text-left">Client</th><th className="py-2 text-left">Reliability</th><th className="py-2 text-left">Completion</th><th className="py-2 text-left">Risk</th></tr>
                  </thead>
                  <tbody>
                    {rankingRows.map((row) => (
                      <tr key={`rank-${row.id}`} className="border-t">
                        <td className="py-2">{row.clientName}</td>
                        <td>{row.reliabilityScore}</td>
                        <td>{row.completionRate.toFixed(1)}%</td>
                        <td>{row.reliabilityScore >= 85 ? "Reliable" : row.reliabilityScore >= 70 ? "Moderate" : "High Risk"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
            <Card className="rounded-lg">
              <CardHeader><CardTitle className="text-base">Team Leaderboard</CardTitle></CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead className="text-muted-foreground">
                    <tr><th className="py-2 text-left">Team</th><th className="py-2 text-left">Handled</th><th className="py-2 text-left">Avg Review</th><th className="py-2 text-left">Approval %</th></tr>
                  </thead>
                  <tbody>
                    {teamLeaderboard.map((row) => (
                      <tr key={`team-${row.teamName}`} className="border-t">
                        <td className="py-2">{row.teamName}</td>
                        <td>{row.handled}</td>
                        <td>
                          {row.avgReviewSeconds != null
                            ? formatAdaptiveAnalyticsDuration(row.avgReviewSeconds)
                            : "—"}
                        </td>
                        <td>{row.approvalRatePercent != null ? `${row.approvalRatePercent}%` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </section>
        </div>
      ) : null}

      {tab === "risk" ? (
        <div className="space-y-4">
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="At-risk (past due, non-terminal)"
              value={String(atRiskKpi)}
              detail={
                hasAnalyticsFilters
                  ? "Matches request is_overdue (due_at in the past; not completed/rejected/expired/archived)"
                  : "Same cohort as loaded requests · aligns with DocumentRequest::isOverdue()"
              }
              tone="orange"
              icon={<TriangleAlert className="size-4" />}
            />
            <MetricCard
              title="Overdue Cases"
              value={String(overdueCases)}
              detail="Counts requests where due_at has passed and workflow is still non-terminal (API is_overdue)"
              tone="brand"
              icon={<AlarmClock className="size-4" />}
            />
            <MetricCard
              title="Requests with rejections"
              value={
                completedInFilter <= 0
                  ? "—"
                  : `${rejectionRateAmongCompleted?.toFixed(1) ?? "0"}%`
              }
              detail={
                completedInFilter <= 0
                  ? "No completed requests in this filter"
                  : `${completedWithRejections} of ${completedInFilter} completed requests had ≥1 rejected document`
              }
              tone="violet"
              icon={<Activity className="size-4" />}
            />
            <MetricCard
              title="Submission approval rate"
              value={
                submissionApprovalStats != null ? `${submissionApprovalStats.rate}%` : "—"
              }
              detail={
                submissionApprovalStats != null
                  ? `Approved ÷ (approved + submitted-only) · ${submissionApprovalStats.approved + submissionApprovalStats.submitted} docs`
                  : "No submitted or approved-only documents in filtered requests"
              }
              tone="blue"
              icon={<Gauge className="size-4" />}
            />
          </section>

          <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <Card className="rounded-lg">
              <CardHeader><CardTitle className="text-base">Risk Severity Matrix</CardTitle></CardHeader>
              <CardContent>
                {scatterPoints.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    Not enough responsiveness data to plot the matrix.
                  </p>
                ) : (
                  <ScatterChart points={scatterPoints} maxX={scatterMaxX} />
                )}
              </CardContent>
            </Card>
            <div className="space-y-4">
              <Card className="rounded-lg">
                <CardHeader>
                  <CardTitle className="text-base">Template Comparison</CardTitle>
                  <p className="text-muted-foreground text-sm">Completion time & rejection rate</p>
                </CardHeader>
                <CardContent>
                  <TemplateComparisonChart rows={templateComparisonData} />
                </CardContent>
              </Card>
              <Card className="rounded-lg">
                <CardHeader>
                  <CardTitle className="text-base">Revision Trend</CardTitle>
                  <p className="text-muted-foreground text-sm font-normal">
                    Rejected documents summed per week (by request activity timestamp).
                  </p>
                </CardHeader>
                <CardContent>
                  {revisionTrendValues.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No rejection activity in the current filter.</p>
                  ) : (
                    <LineMiniChart values={revisionTrendValues} startColor="#f472b6" endColor="#8b5cf6" />
                  )}
                </CardContent>
              </Card>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader><CardTitle className="text-base">Live Alerts Feed</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {(hasAnalyticsFilters ? filteredRequestsPayload : requestsAll.data ?? [])
                  .filter((request) => request.is_overdue || request.state.value === "awaiting_review")
                  .slice(0, 4)
                  .map((request) => (
                    <div key={`alert-${request.id}`} className="rounded-sm border px-3 py-2 text-sm">
                      <p className="font-medium">
                        {request.is_overdue ? "Overdue review pending" : "Awaiting review follow-up"}
                      </p>
                      <p className="text-muted-foreground">
                        {request.reference} - {request.primary_applicant.name}
                      </p>
                    </div>
                  ))}
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader><CardTitle className="text-base">Optimization Recommendations</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {optimizationRecommendations.map((text, idx) => (
                  <Recommendation key={`opt-${idx}`} text={text} />
                ))}
              </CardContent>
            </Card>
          </section>
        </div>
      ) : null}

    </div>
  );
}

function ClientReliabilityBreakdown({ cohort }: { cohort: ClientReliabilityCohort }) {
  const w = CLIENT_RELIABILITY_WEIGHTS;
  const wc = Math.round(w.completion * 100);
  const wr = Math.round(w.rejectionFreeRequests * 100);
  const wo = Math.round(w.overdueFreeRequests * 100);
  const we = Math.round(w.engagement * 100);
  return (
    <div className="mt-2 space-y-2 text-xs leading-snug text-white/88">
      <ul className="list-none space-y-1">
        <li>• Completion: {cohort.completionPct.toFixed(0)}%</li>
        <li>• Rejections: {cohort.rejectionRequestPct.toFixed(0)}% (requests with ≥1 rejected doc)</li>
        <li>• Overdue: {cohort.overduePct.toFixed(0)}%</li>
        <li>
          • Engagement: {cohort.engagementTier}{" "}
          <span className="text-white/75">
            (portal touch {cohort.viewedPct.toFixed(0)}% · speed blend)
          </span>
        </li>
      </ul>
      <p className="border-t border-white/25 pt-2 text-[10px] leading-relaxed text-white/72">
        Formula: {wc}% × avg completion + {wr}% × (100 − rejection%) + {wo}% × (100 − overdue%) +{" "}
        {we}% × engagement score ({ENGAGEMENT_VIEW_WEIGHT * 100}% portal-touch rate +{" "}
        {ENGAGEMENT_RESPONSE_WEIGHT * 100}% normalized client response vs{" "}
        {Math.round(CLIENT_RESPONSE_REFERENCE_SECONDS / 86_400)}d reference).
      </p>
      {cohort.hints.length > 0 ? (
        <p className="text-[11px] font-medium text-amber-100">{cohort.hints.join(" · ")}</p>
      ) : null}
    </div>
  );
}

function MetricCard({
  title,
  value,
  delta,
  detail,
  richDetail,
  negative = false,
  tone = "violet",
  icon,
}: {
  title: string;
  value: string;
  delta?: string | null;
  detail?: string;
  richDetail?: React.ReactNode;
  negative?: boolean;
  tone?: "brand" | "green" | "blue" | "violet" | "orange";
  icon?: React.ReactNode;
}) {
  const toneClass =
    tone === "brand"
      ? "bg-brand-gradient text-white shadow-[0_16px_32px_rgba(139,92,246,0.30)]"
      : tone === "green"
        ? "bg-green-gradient text-white shadow-[0_16px_32px_rgba(16,185,129,0.30)]"
        : tone === "blue"
          ? "bg-blue-gradient text-white shadow-[0_16px_32px_rgba(59,130,246,0.30)]"
          : tone === "orange"
            ? "bg-orange-gradient text-white shadow-[0_16px_32px_rgba(245,158,11,0.30)]"
            : "bg-violet-gradient text-white shadow-[0_16px_32px_rgba(99,102,241,0.30)]";

  return (
    <Card className={`rounded-lg border-transparent ${toneClass}`}>
      <CardHeader className="flex flex-row items-start justify-between pb-2">
        <CardTitle className="text-sm text-white/85">{title}</CardTitle>
        <div className="rounded-md bg-white/20 p-2 text-white/90">
          {icon ?? <Activity className="size-4" />}
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-semibold">{value}</p>
        {delta ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                negative ? "bg-white/20 text-red-100" : "bg-white/20 text-emerald-100"
              }`}
            >
              {negative ? <ArrowDownRight className="size-3" /> : <ArrowUpRight className="size-3" />}
              {delta}
            </span>
            {detail ? <span className="text-white/80">{detail}</span> : null}
          </div>
        ) : richDetail ? (
          richDetail
        ) : detail ? (
          <p className="mt-2 text-xs text-white/80">{detail}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ClientSegmentationDonut({
  reliable,
  moderate,
  highRisk,
}: {
  reliable: number;
  moderate: number;
  highRisk: number;
}) {
  const sum = reliable + moderate + highRisk;
  if (sum === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No requests match the current filters for segmentation.
      </p>
    );
  }
  const total = sum;
  const rRatio = reliable / total;
  const mRatio = moderate / total;
  const hRatio = highRisk / total;
  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const rDash = circumference * rRatio;
  const mDash = circumference * mRatio;
  const hDash = circumference * hRatio;

  return (
    <div className="space-y-4">
      <div className="text-muted-foreground text-sm">By reliability & risk profile</div>
      <div className="flex justify-center">
        <div className="relative h-[220px] w-[220px]">
          <svg viewBox="0 0 220 220" className="h-full w-full">
            <circle cx="110" cy="110" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="24" />
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="#10b981"
              strokeWidth="24"
              strokeDasharray={`${rDash} ${circumference - rDash}`}
              strokeDashoffset={0}
              transform="rotate(-90 110 110)"
            />
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="24"
              strokeDasharray={`${mDash} ${circumference - mDash}`}
              strokeDashoffset={-rDash}
              transform="rotate(-90 110 110)"
            />
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="#ef4444"
              strokeWidth="24"
              strokeDasharray={`${hDash} ${circumference - hDash}`}
              strokeDashoffset={-(rDash + mDash)}
              transform="rotate(-90 110 110)"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p className="text-5xl font-semibold leading-none">{total}</p>
            <p className="text-muted-foreground text-sm">Requests</p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-6 text-sm">
        <span className="inline-flex items-center gap-2"><span className="size-3 rounded-full bg-emerald-500" />Reliable</span>
        <span className="inline-flex items-center gap-2"><span className="size-3 rounded-full bg-amber-500" />Moderate</span>
        <span className="inline-flex items-center gap-2"><span className="size-3 rounded-full bg-red-500" />High Risk</span>
      </div>
    </div>
  );
}

function Recommendation({ text }: { text: string }) {
  return (
    <div className="rounded-sm border border-emerald-100 bg-emerald-50/40 p-3">
      <p className="font-medium">{text}</p>
    </div>
  );
}

function degRad(d: number): number {
  return (d * Math.PI) / 180;
}

function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const t = degRad(deg);
  return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
}

function donutArcPath(cx: number, cy: number, r: number, startDeg: number, sweepDeg: number): string {
  const endDeg = startDeg + sweepDeg;
  const p1 = polar(cx, cy, r, startDeg);
  const p2 = polar(cx, cy, r, endDeg);
  const largeArc = sweepDeg > 180 ? 1 : 0;
  return `M ${p1.x} ${p1.y} A ${r} ${r} 0 ${largeArc} 1 ${p2.x} ${p2.y}`;
}

function PipelineByStateDonut({
  total,
  rows,
  arcs,
  selectedStages,
  onToggleStage,
}: {
  total: number;
  rows: Array<{ key: string; label: string; count: number; pct: number }>;
  arcs: PipelineArcSegment[];
  selectedStages: string[];
  onToggleStage: (key: string) => void;
}) {
  /** ViewBox sized for outer labels; donut ring scaled up inside same footprint as card column. */
  const VB_W = 372;
  const VB_H = 322;
  const cx = VB_W / 2;
  const cy = VB_H / 2;
  const R_MID = 96;
  const STROKE = 44;
  const LABEL_RADIUS_OUTER = R_MID + STROKE / 2 + 26;
  const holeR = R_MID - STROKE / 2 + 1;

  if (total <= 0) {
    return (
      <div className="flex flex-col items-center gap-5 py-8">
        <div className="relative flex size-[148px] items-center justify-center">
          <svg className="absolute inset-0 size-full text-slate-300" viewBox="0 0 120 120" aria-hidden>
            <circle cx="60" cy="60" r="46" fill="none" stroke="currentColor" strokeWidth="14" strokeDasharray="6 10" />
          </svg>
          <span className="text-muted-foreground relative px-3 text-center text-xs font-semibold">No data</span>
        </div>
        <p className="text-muted-foreground max-w-sm text-center text-sm">
          No requests in the selected period — segments update once volume is available.
        </p>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="relative mx-auto w-full max-w-full shrink-0 px-0">
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="block h-auto w-full"
          preserveAspectRatio="xMidYMid meet"
          overflow="visible"
          role="img"
          aria-label={`Pipeline states across ${total} requests`}
        >
          <circle
            cx={cx}
            cy={cy}
            r={R_MID}
            fill="none"
            stroke="#e8eef7"
            strokeWidth={STROKE}
            opacity={0.65}
          />
          {arcs.map((a, i) => (
            <g key={`arc-${a.key}-${i}`}>
              <title>{`${a.label}: ${a.count} requests (${a.pct}% of total)`}</title>
              <path
                d={donutArcPath(cx, cy, R_MID, a.startDeg, a.sweepDeg)}
                fill="none"
                stroke={a.color}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          ))}
          <circle cx={cx} cy={cy} r={holeR} fill="#ffffff" stroke="#f1f5f9" strokeWidth={1} />
          <text
            x={cx}
            y={cy - 6}
            textAnchor="middle"
            fill="#0f172a"
            fontSize={30}
            fontWeight={600}
            fontFamily="system-ui, sans-serif"
          >
            {total}
          </text>
          <text
            x={cx}
            y={cy + 20}
            textAnchor="middle"
            fill="#64748b"
            fontSize={12}
            fontWeight={600}
            letterSpacing="0.06em"
            fontFamily="system-ui, sans-serif"
          >
            TOTAL
          </text>
          {arcs.map((a, i) => {
            const r0 = R_MID + STROKE / 2 + 3;
            const r1 = R_MID + STROKE / 2 + 18;
            const p0 = polar(cx, cy, r0, a.midDeg);
            const p1 = polar(cx, cy, r1, a.midDeg);
            const pT = polar(cx, cy, LABEL_RADIUS_OUTER, a.midDeg);
            const cos = Math.cos(degRad(a.midDeg));
            let anchor: "start" | "middle" | "end" = "middle";
            let dx = 0;
            if (cos > 0.28) {
              anchor = "start";
              dx = 5;
            } else if (cos < -0.28) {
              anchor = "end";
              dx = -5;
            }
            const label = `${a.count} (${a.pct}%)`;
            return (
              <g key={`lbl-${a.key}-${i}`}>
                <line
                  x1={p0.x}
                  y1={p0.y}
                  x2={p1.x}
                  y2={p1.y}
                  stroke={a.color}
                  strokeWidth={1.35}
                  opacity={0.88}
                  strokeLinecap="round"
                />
                <text
                  x={pT.x + dx}
                  y={pT.y + 4}
                  textAnchor={anchor}
                  fill="#334155"
                  fontSize={12}
                  fontWeight={600}
                  fontFamily="system-ui, sans-serif"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap justify-center gap-2 border-t border-slate-200/70 pt-2">
        {rows.map((row) => {
          const active = selectedStages.includes(row.key);
          return (
            <button
              key={`pill-${row.key}`}
              type="button"
              aria-pressed={active}
              title={`${row.label}: ${row.count} (${row.pct}%). Click to filter the dashboard.`}
              onClick={() => onToggleStage(row.key)}
              className={`bg-background/95 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs shadow-sm ring-1 ring-slate-900/[0.04] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 ${
                active
                  ? "border-slate-500 bg-white text-slate-900 shadow-md ring-2 ring-slate-400/35"
                  : "border-slate-200/95 text-slate-700 hover:border-slate-300 hover:bg-white"
              } ${row.count === 0 ? "opacity-[0.52]" : ""}`}
            >
              <span
                className="size-2.5 shrink-0 rounded-[3px] shadow-sm ring-1 ring-black/10"
                style={{ backgroundColor: pipelineSegmentColor(row.key) }}
                aria-hidden
              />
              <span className={`font-semibold ${active ? "text-slate-900" : "text-slate-700"}`}>
                {row.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LineMiniChart({
  values,
  startColor = "#34d399",
  endColor = "#10b981",
}: {
  values: number[];
  startColor?: string;
  endColor?: string;
}) {
  const gradientId = React.useId().replace(/:/g, "");
  const fillId = `${gradientId}-fill`;
  const strokeId = `${gradientId}-stroke`;
  const width = 380;
  const height = 170;
  const padding = 18;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const points = values.map((value, idx) => {
    const x = padding + (idx / Math.max(1, values.length - 1)) * (width - padding * 2);
    const y = padding + ((max - value) / range) * (height - padding * 2);
    return { x, y };
  });
  const linePath = points.reduce((acc, point, idx) => {
    if (idx === 0) return `M ${point.x} ${point.y}`;
    const prev = points[idx - 1]!;
    const controlX = (prev.x + point.x) / 2;
    return `${acc} C ${controlX} ${prev.y}, ${controlX} ${point.y}, ${point.x} ${point.y}`;
  }, "");
  const areaPath = `${linePath} L ${points[points.length - 1]?.x} ${height - padding} L ${points[0]?.x} ${height - padding} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full">
      <defs>
        <linearGradient id={strokeId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={startColor} />
          <stop offset="100%" stopColor={endColor} />
        </linearGradient>
        <linearGradient id={fillId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={startColor} stopOpacity="0.25" />
          <stop offset="100%" stopColor={endColor} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${fillId})`} />
      <path d={linePath} fill="none" stroke={`url(#${strokeId})`} strokeWidth="2.8" />
      {points.map((point, idx) => (
        <circle key={`${point.x}-${point.y}-${idx}`} cx={point.x} cy={point.y} r="2.6" fill={endColor} />
      ))}
    </svg>
  );
}

function CompletionTrendChart({
  points,
}: {
  points: Array<{ label: string; completed: number; dateFull: string }>;
}) {
  const W = 800;
  const H = 300;
  const padding = { top: 20, right: 14, bottom: 54, left: 52 };
  const chartW = W - padding.left - padding.right;
  const chartH = H - padding.top - padding.bottom;

  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const rawMax = Math.max(0, ...points.map((p) => p.completed));
  const maxY = Math.max(4, rawMax);
  const rangeY = Math.max(1, maxY);
  const ticks = 5;

  const n = points.length;
  const xDenom = Math.max(1, n - 1);

  const completedPoints = points.map((point, idx) => ({
    idx,
    ...point,
    x: padding.left + (idx / xDenom) * chartW,
    y: padding.top + ((maxY - point.completed) / rangeY) * chartH,
  }));

  const completedPath = completedPoints.reduce((acc, point, idx) => {
    if (idx === 0) return `M ${point.x} ${point.y}`;
    const prev = completedPoints[idx - 1]!;
    const cx = (prev.x + point.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${point.y}, ${point.x} ${point.y}`;
  }, "");
  const bottomY = padding.top + chartH;
  const areaPath = `${completedPath} L ${completedPoints[completedPoints.length - 1]?.x} ${bottomY} L ${completedPoints[0]?.x} ${bottomY} Z`;

  const yTicks = Array.from({ length: ticks + 1 }, (_, idx) => {
    const value = ((ticks - idx) / ticks) * maxY;
    const y = padding.top + (idx / ticks) * chartH;
    return { value, y };
  });

  const targetXTicks = 7;
  const labelStep = Math.max(1, Math.ceil(n / targetXTicks));
  const showXLabel = (idx: number) =>
    idx === 0 || idx === n - 1 || idx % labelStep === 0;

  const hovered = hoverIdx != null ? points[hoverIdx] : null;

  return (
    <div className="w-full space-y-1">
      <div className="text-muted-foreground text-xs">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block size-2 rounded-full bg-emerald-500" />
          Completions per day
        </span>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block aspect-[800/300] w-full"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Daily completions trend"
        >
          <defs>
            <linearGradient id="completion-line" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#22c55e" />
            </linearGradient>
            <linearGradient id="completion-fill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#22c55e" stopOpacity="0.03" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => (
            <g key={tick.y}>
              <line
                x1={padding.left}
                y1={tick.y}
                x2={padding.left + chartW}
                y2={tick.y}
                stroke="var(--border)"
                strokeWidth="1"
              />
              <text
                x={padding.left - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[11px]"
              >
                {Math.round(tick.value)}
              </text>
            </g>
          ))}

          <path d={areaPath} fill="url(#completion-fill)" />
          <path d={completedPath} fill="none" stroke="url(#completion-line)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />

          {completedPoints.map((point) => (
            <g key={`pt-${point.idx}`} className="cursor-crosshair">
              <title>{`${point.dateFull}: ${point.completed} completion${point.completed === 1 ? "" : "s"}`}</title>
              <circle
                cx={point.x}
                cy={point.y}
                r="14"
                fill="transparent"
                onMouseEnter={() => setHoverIdx(point.idx)}
                onMouseLeave={() => setHoverIdx(null)}
              />
              <circle
                cx={point.x}
                cy={point.y}
                r={hoverIdx === point.idx ? 5.5 : 4}
                fill="#10b981"
                className="pointer-events-none transition-[r] duration-150"
              />
            </g>
          ))}

          {completedPoints.map((point) =>
            showXLabel(point.idx) ? (
              <text
                key={`xl-${point.idx}`}
                x={point.x}
                y={bottomY + 20}
                textAnchor={point.idx === 0 ? "start" : point.idx === n - 1 ? "end" : "middle"}
                className="fill-muted-foreground text-[11px]"
              >
                {point.label}
              </text>
            ) : null,
          )}
        </svg>
      </div>

      <p className="text-muted-foreground text-xs">
        {hovered ? (
          <>
            <span className="font-medium text-foreground">{hovered.dateFull}</span>
            {" · "}
            <span>
              {hovered.completed} completion{hovered.completed === 1 ? "" : "s"}
            </span>
          </>
        ) : (
          <span className="opacity-70">Hover a point for exact date and count.</span>
        )}
      </p>
    </div>
  );
}

function TemplateComparisonChart({
  rows,
}: {
  rows: Array<{ template: string; avgCompletionDays: number; rejectionRate: number }>;
}) {
  if (rows.length === 0) {
    return <p className="text-muted-foreground text-sm">No data available for the current filters.</p>;
  }

  const width = 620;
  const height = 280;
  const padding = { top: 24, right: 18, bottom: 66, left: 38 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;
  const maxValue = Math.max(
    10,
    ...rows.flatMap((row) => [row.avgCompletionDays, row.rejectionRate]),
  );
  const ticks = 5;
  const barGroupWidth = chartW / rows.length;
  const barWidth = Math.min(24, barGroupWidth * 0.28);

  return (
    <div className="space-y-2">
      <div className="text-muted-foreground flex items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block size-2 rounded-full bg-violet-500" />
          Avg Completion (days)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block size-2 rounded-full bg-red-500" />
          Rejection %
        </span>
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[280px] w-full min-w-[560px]">
          {Array.from({ length: ticks + 1 }, (_, idx) => {
            const value = ((ticks - idx) / ticks) * maxValue;
            const y = padding.top + (idx / ticks) * chartH;
            return (
              <g key={`tick-${idx}`}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={padding.left + chartW}
                  y2={y}
                  stroke="var(--border)"
                  strokeWidth="1"
                />
                <text x={padding.left - 6} y={y + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">
                  {Math.round(value)}
                </text>
              </g>
            );
          })}

          {rows.map((row, idx) => {
            const groupX = padding.left + idx * barGroupWidth + barGroupWidth / 2;
            const completionHeight = (row.avgCompletionDays / maxValue) * chartH;
            const rejectionHeight = (row.rejectionRate / maxValue) * chartH;
            const completionY = padding.top + chartH - completionHeight;
            const rejectionY = padding.top + chartH - rejectionHeight;
            return (
              <g key={`${row.template}-${idx}`}>
                <rect
                  x={groupX - barWidth - 4}
                  y={completionY}
                  width={barWidth}
                  height={completionHeight}
                  rx="3"
                  fill="#8b5cf6"
                  opacity="0.95"
                />
                <rect
                  x={groupX + 4}
                  y={rejectionY}
                  width={barWidth}
                  height={rejectionHeight}
                  rx="3"
                  fill="#ef4444"
                  opacity="0.95"
                />
                <text
                  x={groupX}
                  y={padding.top + chartH + 28}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px]"
                  transform={`rotate(-14 ${groupX} ${padding.top + chartH + 28})`}
                >
                  {row.template}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function ScatterChart({
  points,
  maxX,
}: {
  points: Array<{ x: number; y: number; risk: string }>;
  maxX: number;
}) {
  const width = 620;
  const height = 220;
  const xmax = Math.max(1, maxX);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full">
      <text x={14} y={height - 8} className="fill-muted-foreground text-[10px]">
        Hours to portal view →
      </text>
      <text x={8} y={72} className="fill-muted-foreground text-[10px]" transform={`rotate(-90 8 72)`}>
        Completion %
      </text>
      <rect x="32" y="12" width={width - 52} height={height - 40} fill="transparent" stroke="#e5e7eb" />
      {points.map((point, idx) => {
        const fill =
          point.risk === "High Risk" ? "#ef4444" : point.risk === "Moderate" ? "#f59e0b" : "#10b981";
        const cx = 40 + (clamp(point.x, 0, xmax) / xmax) * (width - 70);
        const cy = 20 + ((100 - clamp(point.y, 0, 100)) / 100) * (height - 60);
        return <circle key={`${point.risk}-${idx}`} cx={cx} cy={cy} r="4" fill={fill} fillOpacity="0.85" />;
      })}
    </svg>
  );
}
