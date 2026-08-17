import { parseISO } from "date-fns";

import type { TenantAuditItem } from "@/lib/api/schemas/audit";

export type AuditSeverity = "critical" | "warning" | "success" | "info";

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function pickString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

export function pickRequestUuid(row: TenantAuditItem): string | null {
  const after = asRecord(row.after_state);
  const meta = asRecord(row.metadata);
  const entityType = row.entity_type ?? "";
  const entityId = row.entity_id ?? "";

  if (entityType.includes("DocumentRequest") && entityId.length >= 36) {
    return entityId;
  }
  if ((entityType === "request" || entityType.endsWith("\\request")) && entityId.length === 36) {
    return entityId;
  }

  return pickString(after.request_uuid, meta.request_uuid);
}

export function resolveSeverity(row: TenantAuditItem): AuditSeverity {
  const s = row.presentation?.severity;
  if (s === "critical" || s === "warning" || s === "success" || s === "info") return s;
  return "info";
}

export function buildContextAction(row: TenantAuditItem): { href: string; label: string } | null {
  const dl = row.presentation?.deep_link;
  const after = asRecord(row.after_state);
  const meta = asRecord(row.metadata);
  const commentUuid = pickString(after.comment_uuid, meta.comment_uuid);

  const requestUuid = dl?.request_uuid ?? pickRequestUuid(row);
  if (requestUuid) {
    const params = new URLSearchParams();
    const docUuid = dl?.document_uuid ?? null;
    if (docUuid) params.set("document", docUuid);
    if (commentUuid) params.set("comment", commentUuid);
    const qs = params.toString();
    return {
      href: `/requests/${requestUuid}${qs ? `?${qs}` : ""}`,
      label: docUuid ? "Open document" : "Open request",
    };
  }

  if (row.action.startsWith("template.")) {
    return { href: "/templates", label: "Open templates" };
  }
  if (row.action.startsWith("user.")) {
    return { href: "/settings/billing-team", label: "Open team" };
  }
  if (row.action.startsWith("recycle_bin.")) {
    return { href: "/recycle-bin", label: "Open recycle bin" };
  }

  return null;
}

/** Short label for noisy automation user-agents (full raw string stays in technical details). */
export function formatUserAgentSummary(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  const t = raw.trim();
  if (/axios\/|node-fetch|\bnode\.js\b|^node\b/i.test(t) && t.length < 180) {
    return "Automation / Node client";
  }
  return null;
}

export type AuditDisplayEntry =
  | { kind: "single"; item: TenantAuditItem }
  | { kind: "burst"; items: TenantAuditItem[] };

const BURST_MS = 60_000;

function burstRequestKey(row: TenantAuditItem): string | null {
  return row.presentation?.deep_link?.request_uuid ?? pickRequestUuid(row);
}

function rowActorKind(row: TenantAuditItem): string {
  return row.presentation?.actor_kind ?? "system";
}

function latestTs(entry: AuditDisplayEntry): number {
  if (entry.kind === "single") {
    return entry.item.created_at ? parseISO(entry.item.created_at).getTime() : 0;
  }
  return Math.max(
    ...entry.items.map((i) => (i.created_at ? parseISO(i.created_at).getTime() : 0)),
  );
}

/**
 * Groups consecutive applicant events on the same request within ~60s (chronological chain).
 */
export function clusterApplicantBursts(items: TenantAuditItem[]): AuditDisplayEntry[] {
  if (items.length === 0) return [];

  const asc = [...items].sort((a, b) => {
    const ta = a.created_at ? parseISO(a.created_at).getTime() : 0;
    const tb = b.created_at ? parseISO(b.created_at).getTime() : 0;
    return ta - tb;
  });

  const out: AuditDisplayEntry[] = [];
  let i = 0;

  while (i < asc.length) {
    const cluster: TenantAuditItem[] = [asc[i]!];
    let j = i + 1;

    while (j < asc.length) {
      const prev = cluster[cluster.length - 1]!;
      const next = asc[j]!;
      const tPrev = prev.created_at ? parseISO(prev.created_at).getTime() : 0;
      const tNext = next.created_at ? parseISO(next.created_at).getTime() : 0;
      const gap = tNext - tPrev;
      const rkPrev = burstRequestKey(prev);
      const rkNext = burstRequestKey(next);
      const sameRequest =
        rkPrev !== null && rkPrev !== "" && rkPrev === rkNext && rkNext !== null;
      const applicantBurst =
        rowActorKind(prev) === "applicant" && rowActorKind(next) === "applicant";

      if (applicantBurst && sameRequest && gap <= BURST_MS) {
        cluster.push(next);
        j++;
      } else {
        break;
      }
    }

    if (cluster.length >= 2) {
      out.push({ kind: "burst", items: cluster });
    } else {
      out.push({ kind: "single", item: cluster[0]! });
    }

    i = j;
  }

  return out.sort((a, b) => latestTs(b) - latestTs(a));
}

export function severityAccent(severity: AuditSeverity): string {
  switch (severity) {
    case "critical":
      return "border-l-red-500 bg-red-500/[0.03]";
    case "warning":
      return "border-l-amber-500 bg-amber-500/[0.03]";
    case "success":
      return "border-l-emerald-500 bg-emerald-500/[0.03]";
    default:
      return "border-l-sky-500 bg-sky-500/[0.03]";
  }
}

const SEVERITY_RANK: Record<AuditSeverity, number> = {
  critical: 0,
  warning: 1,
  success: 2,
  info: 3,
};

export function maxSeverity(items: TenantAuditItem[]): AuditSeverity {
  let best: AuditSeverity = "info";
  for (const it of items) {
    const s = resolveSeverity(it);
    if (SEVERITY_RANK[s] < SEVERITY_RANK[best]) best = s;
  }
  return best;
}
