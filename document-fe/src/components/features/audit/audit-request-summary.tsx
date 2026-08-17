"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { TenantAuditItem } from "@/lib/api/schemas/audit";
import type { DocumentRequest } from "@/lib/api/schemas/requests";
import { cn } from "@/lib/utils";

type Props = {
  request: DocumentRequest;
  /** Newest-visible audit row on the current page (for “last action” quick read). */
  latestEvent?: TenantAuditItem | null;
};

function formatDuration(ms: number): string {
  const sec = Math.round(ms / 1000);
  if (sec < 90) return `${sec} sec`;
  const min = Math.round(sec / 60);
  if (min < 90) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} hr`;
  const d = Math.round(h / 24);
  return `${d} days`;
}

export function AuditRequestSummaryCard({ request, latestEvent }: Props) {
  const docs = request.documents ?? [];
  const approved = docs.filter((d) => d.status === "approved").length;
  const rejected = docs.filter((d) => d.status === "rejected").length;
  const total = docs.length > 0 ? docs.length : (request.progress?.total ?? 0);

  const terminal = ["rejected", "expired", "archived"];
  const isTerminal = terminal.includes(request.state.value);
  const endIso = request.completed_at ?? (isTerminal ? request.updated_at : null);

  let elapsedLabel: string | null = null;
  if (request.created_at && endIso) {
    const ms = new Date(endIso).getTime() - new Date(request.created_at).getTime();
    if (Number.isFinite(ms) && ms >= 0) {
      elapsedLabel = formatDuration(ms);
    }
  }

  const lastTitle =
    latestEvent?.presentation?.title?.trim() ||
    latestEvent?.summary?.trim().split(/[.!?]/)[0]?.trim() ||
    null;

  return (
    <section
      aria-label="Request summary"
      className="border-border bg-card space-y-4 rounded-xl border p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Request summary</h2>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {request.reference}
            {request.primary_applicant?.name ? ` · ${request.primary_applicant.name}` : null}
          </p>
        </div>
        <Button size="sm" variant="outline" asChild>
          <Link href={`/requests/${request.id}`}>Open request</Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Current status" value={request.state.label} />
        <Stat label="Checklist items" value={total > 0 ? String(total) : "—"} />
        <Stat label="Approved" value={String(approved)} accent="success" />
        <Stat label="Rejected" value={String(rejected)} accent={rejected > 0 ? "critical" : undefined} />
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-md border px-3 py-2">
          <p className="text-muted-foreground text-[11px] font-medium uppercase tracking-wide">
            Last action (this page)
          </p>
          <p className="text-foreground mt-1 text-sm font-medium leading-snug">
            {lastTitle ?? "—"}
          </p>
        </div>
        <div className="rounded-md border px-3 py-2">
          <p className="text-muted-foreground text-[11px] font-medium uppercase tracking-wide">
            Time to outcome
          </p>
          <p className="text-foreground mt-1 text-sm font-medium leading-snug">
            {elapsedLabel
              ? `${elapsedLabel} (created → ${request.completed_at ? "completed" : isTerminal ? "closed" : "last update"})`
              : request.state.value === "completed" || isTerminal
                ? "—"
                : "In progress"}
          </p>
        </div>
      </div>
    </section>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: "success" | "critical";
}) {
  return (
    <div className="rounded-md border px-3 py-2">
      <p className="text-muted-foreground text-[11px] font-medium uppercase tracking-wide">{label}</p>
      <p
        className={cn(
          "mt-1 text-sm font-semibold tabular-nums",
          accent === "success" && "text-emerald-700 dark:text-emerald-400",
          accent === "critical" && "text-destructive",
        )}
      >
        {value}
      </p>
    </div>
  );
}
