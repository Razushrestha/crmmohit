"use client";

import { format, isToday, isYesterday, parseISO } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";

import { AuditRequestSummaryCard } from "@/components/features/audit/audit-request-summary";
import {
  asRecord,
  buildContextAction,
  clusterApplicantBursts,
  formatUserAgentSummary,
  maxSeverity,
  pickRequestUuid,
  pickString,
  resolveSeverity,
  severityAccent,
  type AuditDisplayEntry,
  type AuditSeverity,
} from "@/components/features/audit/audit-log-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuditLogs } from "@/hooks/use-audit";
import { useRequest } from "@/hooks/use-requests";
import { ApiError } from "@/lib/api/errors";
import type { TenantAuditItem } from "@/lib/api/schemas/audit";
import { cn } from "@/lib/utils";

function dayGroupHeading(iso: string | null | undefined): string {
  if (!iso) {
    return "Unknown date";
  }
  try {
    const d = parseISO(iso);
    if (isToday(d)) {
      return `Today — ${format(d, "EEEE, MMM d, yyyy")}`;
    }
    if (isYesterday(d)) {
      return `Yesterday — ${format(d, "EEEE, MMM d, yyyy")}`;
    }

    return format(d, "EEEE, MMM d, yyyy");
  } catch {
    return "Invalid date";
  }
}

function localTimeLabel(iso: string | null | undefined): string {
  if (!iso) {
    return "—";
  }
  try {
    return format(parseISO(iso), "h:mm a");
  } catch {
    return "—";
  }
}

function dayKey(iso: string | null | undefined): string {
  if (!iso) {
    return "unknown";
  }
  try {
    return format(parseISO(iso), "yyyy-MM-dd");
  } catch {
    return "unknown";
  }
}

function groupByDay(items: TenantAuditItem[]) {
  const out: { key: string; label: string; items: TenantAuditItem[] }[] = [];
  const byKey = new Map<string, { key: string; label: string; items: TenantAuditItem[] }>();

  for (const item of items) {
    const k = dayKey(item.created_at ?? null);
    if (!byKey.has(k)) {
      const g = { key: k, label: dayGroupHeading(item.created_at), items: [] as TenantAuditItem[] };
      byKey.set(k, g);
      out.push(g);
    }
    byKey.get(k)!.items.push(item);
  }

  return out;
}

function stateJson(x: unknown): string {
  if (x === null || x === undefined) {
    return "—";
  }
  try {
    return JSON.stringify(x, null, 2);
  } catch {
    return String(x);
  }
}

function isLikelyUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value.trim(),
  );
}

async function fetchClientPortalUrl(requestUuid: string): Promise<string | null> {
  try {
    const response = await fetch(`/api/requests/${requestUuid}/portal-link`);
    const json = (await response.json()) as { data?: { url?: string } };
    if (!response.ok || typeof json?.data?.url !== "string" || json.data.url === "") {
      return null;
    }
    return json.data.url;
  } catch {
    return null;
  }
}

function AuditClientPortalButton({ requestUuid }: { requestUuid: string }) {
  const [busy, setBusy] = React.useState(false);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={() => {
        void (async () => {
          setBusy(true);
          try {
            const url = await fetchClientPortalUrl(requestUuid);
            if (url) window.open(url, "_blank", "noopener,noreferrer");
          } finally {
            setBusy(false);
          }
        })();
      }}
    >
      {busy ? "Opening…" : "Client portal"}
    </Button>
  );
}

function resolvePortalRequestUuid(row: TenantAuditItem): string | null {
  const fromPresentation = row.presentation?.deep_link?.request_uuid?.trim();
  if (fromPresentation && isLikelyUuid(fromPresentation)) return fromPresentation;
  const picked = pickRequestUuid(row)?.trim();
  if (picked && isLikelyUuid(picked)) return picked;
  return null;
}

function SeverityIcon({ severity }: { severity: AuditSeverity }) {
  switch (severity) {
    case "critical":
      return <AlertCircle className="size-5 shrink-0 text-red-600" aria-hidden />;
    case "warning":
      return <AlertTriangle className="size-5 shrink-0 text-amber-600" aria-hidden />;
    case "success":
      return <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-hidden />;
    default:
      return <Info className="size-5 shrink-0 text-sky-600" aria-hidden />;
  }
}

function primaryLines(row: TenantAuditItem): { title: string; subtitle: string | null } {
  const p = row.presentation;
  if (p?.title) {
    return {
      title: p.title,
      subtitle: p.subtitle?.trim() || null,
    };
  }
  const summary = row.summary?.trim() || "";
  return {
    title: summary.length > 0 ? summary.slice(0, 120) + (summary.length > 120 ? "…" : "") : row.action,
    subtitle: row.actor_label?.trim() || row.actor?.name || null,
  };
}

function AuditTechnicalDetails({ row }: { row: TenantAuditItem }) {
  const [open, setOpen] = React.useState(false);
  const uaShort = formatUserAgentSummary(row.user_agent);
  const meta = asRecord(row.metadata);
  const hasDetails =
    Boolean(row.ip_address) ||
    Boolean(row.user_agent) ||
    row.before_state !== null ||
    row.after_state !== null ||
    Boolean(row.action) ||
    Boolean(row.summary) ||
    Object.keys(meta).length > 0;

  if (!hasDetails) return null;

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs"
      >
        {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        {open ? "Hide" : "View"} technical details
      </button>
      {open ? (
        <dl className="bg-muted/20 mt-2 space-y-2 rounded-md border p-3 font-mono text-xs">
          {row.summary ? (
            <div>
              <dt className="text-muted-foreground font-sans">Verbatim summary (API)</dt>
              <dd className="font-sans text-[13px] leading-snug wrap-break-word whitespace-pre-wrap">
                {row.summary}
              </dd>
            </div>
          ) : null}
          {row.action ? (
            <div>
              <dt className="text-muted-foreground font-sans">Action key</dt>
              <dd className="break-all">{row.action}</dd>
            </div>
          ) : null}
          {row.entity_type ? (
            <div>
              <dt className="text-muted-foreground font-sans">Entity</dt>
              <dd className="break-all">
                {row.entity_type}
                {row.entity_id != null && row.entity_id !== "" ? ` · ${row.entity_id}` : ""}
              </dd>
            </div>
          ) : null}
          {row.ip_address ? (
            <div>
              <dt className="text-muted-foreground font-sans">IP address</dt>
              <dd>{row.ip_address}</dd>
            </div>
          ) : null}
          {row.user_agent ? (
            <div>
              <dt className="text-muted-foreground font-sans">User agent</dt>
              <dd className="font-sans">
                {uaShort ? (
                  <span className="text-muted-foreground mb-1 block text-[11px]">{uaShort}</span>
                ) : null}
                <span className="text-[11px] break-all whitespace-pre-wrap leading-snug">{row.user_agent}</span>
              </dd>
            </div>
          ) : null}
          {Object.keys(meta).length > 0 ? (
            <div>
              <dt className="text-muted-foreground font-sans">Metadata</dt>
              <dd>
                <pre className="max-h-40 overflow-auto wrap-break-word whitespace-pre-wrap p-0">{stateJson(row.metadata)}</pre>
              </dd>
            </div>
          ) : null}
          {row.before_state !== null && row.before_state !== undefined ? (
            <div>
              <dt className="text-muted-foreground font-sans">Before snapshot</dt>
              <dd>
                <pre className="max-h-40 overflow-auto wrap-break-word whitespace-pre-wrap p-0">{stateJson(row.before_state)}</pre>
              </dd>
            </div>
          ) : null}
          {row.after_state !== null && row.after_state !== undefined ? (
            <div>
              <dt className="text-muted-foreground font-sans">After snapshot</dt>
              <dd>
                <pre className="max-h-40 overflow-auto wrap-break-word whitespace-pre-wrap p-0">{stateJson(row.after_state)}</pre>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </div>
  );
}

function StatusTransitionBadge({
  transition,
}: {
  transition: NonNullable<TenantAuditItem["presentation"]>["status_transition"];
}) {
  if (!transition?.from || !transition?.to) return null;
  const scopeLabel =
    transition.scope === "document" ? "Document status" : transition.scope === "request" ? "Request status" : "Status";

  return (
    <p className="text-muted-foreground mt-2 inline-flex flex-wrap items-center gap-2 text-xs">
      <span className="bg-muted rounded-full border px-2 py-0.5 font-medium">
        {scopeLabel}: {transition.from} → {transition.to}
      </span>
    </p>
  );
}

function AuditActions({ row }: { row: TenantAuditItem }) {
  const workspace = buildContextAction(row);
  const portalRu = resolvePortalRequestUuid(row);

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {workspace ? (
        <Button variant="default" size="sm" asChild>
          <Link href={workspace.href}>{workspace.label}</Link>
        </Button>
      ) : null}
      {portalRu ? <AuditClientPortalButton requestUuid={portalRu} /> : null}
    </div>
  );
}

function AuditSingleRow({ row }: { row: TenantAuditItem }) {
  const severity = resolveSeverity(row);
  const { title, subtitle } = primaryLines(row);
  const who = row.actor_label?.trim() || row.actor?.name || "—";
  const reason = row.presentation?.reason?.trim();
  const after = asRecord(row.after_state);
  const meta = asRecord(row.metadata);
  const excerpt = pickString(after.body_excerpt, meta.body_excerpt);

  return (
    <li
      className={cn(
        "border-border/60 border-b last:border-0",
        "border-l-4",
        severityAccent(severity),
      )}
    >
      <div className="flex gap-3 p-3 sm:p-4">
        <SeverityIcon severity={severity} />
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[5rem_1fr] sm:gap-4">
          <time className="text-muted-foreground shrink-0 text-xs sm:pt-0.5" dateTime={row.created_at ?? undefined}>
            {localTimeLabel(row.created_at ?? null)}
          </time>
          <div className="min-w-0 space-y-1">
            <p className="text-foreground text-base font-semibold leading-snug wrap-break-word">{title}</p>
            {subtitle ? (
              <p className="text-muted-foreground text-sm wrap-break-word">{subtitle}</p>
            ) : (
              <p className="text-muted-foreground text-sm">
                Actor: <span className="text-foreground font-medium">{who}</span>
                {row.actor?.email && row.actor_label !== row.actor.name ? (
                  <span className="block text-xs opacity-80 wrap-break-word">{row.actor.email}</span>
                ) : null}
              </p>
            )}
            <StatusTransitionBadge transition={row.presentation?.status_transition} />
            {reason ? (
              <div className="border-border bg-muted/30 mt-2 rounded-md border px-3 py-2">
                <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-wide">Reason</p>
                <p className="text-foreground mt-1 text-sm wrap-break-word">{reason}</p>
              </div>
            ) : null}
            {excerpt ? (
              <p className="text-muted-foreground mt-2 rounded-md border bg-slate-50 px-2 py-1 text-xs italic dark:bg-slate-950/40">
                “{excerpt}”
              </p>
            ) : null}
            <AuditActions row={row} />
            <AuditTechnicalDetails row={row} />
          </div>
        </div>
      </div>
    </li>
  );
}

function AuditBurstRow({ items }: { items: TenantAuditItem[] }) {
  const severity = maxSeverity(items);
  const sorted = [...items].sort((a, b) => {
    const tb = b.created_at ? parseISO(b.created_at).getTime() : 0;
    const ta = a.created_at ? parseISO(a.created_at).getTime() : 0;
    return tb - ta;
  });
  const latest = sorted[0];
  const headlineTime = latest?.created_at ? localTimeLabel(latest.created_at) : "—";
  const ctx = latest ? buildContextAction(latest) : null;
  const portalRu = latest ? resolvePortalRequestUuid(latest) : null;

  return (
    <li
      className={cn(
        "border-border/60 border-b last:border-0",
        "border-l-4",
        severityAccent(severity),
      )}
    >
      <div className="flex gap-3 p-3 sm:p-4">
        <SeverityIcon severity={severity} />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-foreground text-base font-semibold">Applicant activity · {headlineTime}</p>
            <p className="text-muted-foreground mt-0.5 text-sm">
              {(() => {
                const first = sorted[0]?.created_at;
                const last = sorted[sorted.length - 1]?.created_at;
                if (!first || !last) return `${sorted.length} related portal events grouped`;
                const span = Math.max(
                  0,
                  Math.round(
                    (parseISO(first).getTime() - parseISO(last).getTime()) / 1000,
                  ),
                );
                return `${sorted.length} related portal events · ${span}s cluster`;
              })()}
            </p>
          </div>
          <ul className="space-y-3 border-l border-dashed pl-3">
            {sorted.map((row) => {
              const title = primaryLines(row).title;
              return (
                <li key={row.id} className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-muted-foreground text-xs tabular-nums">
                      {localTimeLabel(row.created_at ?? null)}
                    </span>
                    <span className="text-foreground text-sm font-medium">{title}</span>
                  </div>
                  <AuditTechnicalDetails row={row} />
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            {ctx ? (
              <Button variant="default" size="sm" asChild>
                <Link href={ctx.href}>{ctx.label}</Link>
              </Button>
            ) : null}
            {portalRu ? <AuditClientPortalButton requestUuid={portalRu} /> : null}
          </div>
        </div>
      </div>
    </li>
  );
}

function renderDayEntries(entries: AuditDisplayEntry[]) {
  return entries.map((entry, idx) => {
    if (entry.kind === "burst") {
      return <AuditBurstRow key={`burst-${idx}-${entry.items.map((i) => i.id).join("-")}`} items={entry.items} />;
    }
    return <AuditSingleRow key={entry.item.id} row={entry.item} />;
  });
}

export function AuditPage() {
  const searchParams = useSearchParams();
  const requestUuid = searchParams.get("request_uuid")?.trim() ?? "";

  const [q, setQ] = React.useState("");
  const [action, setAction] = React.useState("");
  const [debouncedQ, setDebouncedQ] = React.useState("");
  const [debouncedAction, setDebouncedAction] = React.useState("");
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedQ(q.trim());
      setDebouncedAction(action.trim());
    }, 250);
    return () => window.clearTimeout(id);
  }, [q, action]);
  React.useEffect(() => setPage(1), [debouncedQ, debouncedAction, requestUuid]);

  const query = useAuditLogs({
    q: debouncedQ,
    action: debouncedAction,
    page,
    per_page: 50,
    request_uuid: requestUuid || undefined,
  });

  const requestSummaryQuery = useRequest(requestUuid || undefined);

  const data = query.data;
  const groups = React.useMemo(() => {
    if (!data?.items || data.items.length === 0) return [];
    return groupByDay(data.items).map((g) => ({
      ...g,
      entries: clusterApplicantBursts(g.items),
    }));
  }, [data?.items]);

  const latestOnPage = data?.items?.[0];

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
        <p className="text-muted-foreground max-w-3xl text-sm leading-relaxed">
          Human-readable timeline of tenant activity. Each row shows what happened and who was affected. Use{" "}
          <strong>Open document</strong> or <strong>Open request</strong> to jump straight into the workspace view; use{" "}
          <strong>Client portal</strong> to open the applicant-facing link for the same incident in a new tab. Expand
          technical details for raw payloads — nothing is dropped from the underlying audit stream.
        </p>
      </header>

      {requestUuid ? (
        <>
          {requestSummaryQuery.isLoading ? (
            <p className="text-muted-foreground text-sm">Loading request summary…</p>
          ) : requestSummaryQuery.data ? (
            <AuditRequestSummaryCard request={requestSummaryQuery.data} latestEvent={latestOnPage ?? null} />
          ) : (
            <p className="text-destructive text-sm">
              Could not load this request — summary metrics are unavailable, but audit rows may still appear below.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/audit">Clear request filter</Link>
            </Button>
            <span className="text-muted-foreground text-xs">
              Filtering to request UUID <code className="text-foreground">{requestUuid}</code>
            </span>
          </div>
        </>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Input
          placeholder="Search people, actions, identifiers, IP, or user agent"
          className="max-w-md"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Input
          placeholder="Exact action key (optional)"
          className="max-w-xs"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        />
      </div>

      <section
        className={cn(
          "border-border overflow-hidden rounded-lg border",
          !query.isLoading && !query.isError && (data?.items.length === 0 || !data) ? "bg-muted/5" : "",
        )}
      >
        {query.isLoading ? (
          <p className="text-muted-foreground p-6 text-sm">Loading…</p>
        ) : query.isError ? (
          <p className="text-destructive p-4 text-sm">
            {query.error instanceof ApiError ? query.error.message : "Failed to load audit log."}
          </p>
        ) : !data || data.items.length === 0 ? (
          <p className="text-muted-foreground p-6 text-sm">No events match the current filters.</p>
        ) : (
          <>
            <ul className="divide-border/60 divide-y">
              {groups.map((g) => (
                <li key={g.key}>
                  <h2 className="border-border/60 bg-muted/25 text-muted-foreground border-b px-4 py-2 text-sm font-medium">
                    {g.label}
                  </h2>
                  <ul>{renderDayEntries(g.entries)}</ul>
                </li>
              ))}
            </ul>
            <div className="border-border/60 flex flex-wrap items-center justify-between gap-2 border-t p-3 text-sm text-muted-foreground">
              <span>
                {data?.meta.total ?? 0} total event{(data?.meta.total ?? 0) === 1 ? "" : "s"} · page{" "}
                {data?.meta.current_page ?? 1} of {data?.meta.last_page ?? 1}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= (data?.meta.last_page ?? 1)}
                  onClick={() => setPage((p) => Math.min(data?.meta.last_page ?? 1, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
