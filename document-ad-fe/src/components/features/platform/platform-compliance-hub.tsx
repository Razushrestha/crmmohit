"use client";

import * as React from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toUserMessage } from "@/lib/api/form-errors";
import type {
  PlatformAuditLogItem,
  PlatformComplianceAlert,
  PlatformComplianceOverview,
  PlatformOperatorUser,
} from "@/lib/api/schemas/platform";

type TabKey = "alerts" | "otp" | "consent" | "access" | "retention";

async function fetchEnvelope<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = (await res.json()) as {
    data?: T;
    error?: { message?: string } | null;
  };
  if (!res.ok || payload.error) {
    throw new Error(payload.error?.message ?? "Request failed.");
  }
  if (payload.data === undefined) {
    throw new Error("Empty response.");
  }
  return payload.data;
}

function severityBadgeVariant(
  sev: string,
): "destructive" | "default" | "secondary" | "outline" {
  if (sev === "critical") return "destructive";
  if (sev === "high") return "destructive";
  if (sev === "medium") return "default";
  return "secondary";
}

function Sparkline({
  trend,
}: {
  trend: Array<{
    date: string;
    critical: number;
    high: number;
    medium: number;
    low: number;
  }>;
}) {
  const totals = trend.map(
    (d) => d.critical + d.high + d.medium + d.low,
  );
  const max = Math.max(1, ...totals);
  return (
    <div className="mt-2 flex h-10 items-end gap-px">
      {totals.map((n, i) => (
        <div
          key={trend[i]?.date ?? i}
          className="bg-brand-gradient/80 min-w-[3px] flex-1 rounded-sm opacity-90"
          style={{ height: `${Math.max(8, (n / max) * 100)}%` }}
          title={`${trend[i]?.date ?? ""}: ${n} alert(s)`}
        />
      ))}
    </div>
  );
}

export function PlatformComplianceHub({
  initialOverview,
  canManage,
}: {
  initialOverview: PlatformComplianceOverview;
  canManage: boolean;
}) {
  const [overview, setOverview] =
    React.useState<PlatformComplianceOverview>(initialOverview);
  const [tab, setTab] = React.useState<TabKey>("alerts");
  const [refreshingOverview, setRefreshingOverview] = React.useState(false);

  const refreshOverview = React.useCallback(async () => {
    setRefreshingOverview(true);
    try {
      const data = await fetchEnvelope<PlatformComplianceOverview>(
        "/api/platform/compliance/overview",
      );
      setOverview(data);
    } catch (e) {
      toast.error(toUserMessage(e));
    } finally {
      setRefreshingOverview(false);
    }
  }, []);

  React.useEffect(() => {
    const id = setInterval(() => {
      void refreshOverview();
    }, 45_000);
    return () => clearInterval(id);
  }, [refreshOverview]);

  const counts = overview.open_alert_counts_by_severity ?? {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  const trend = overview.severity_trend_days_14 ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Compliance hub</h1>
          <p className="text-muted-foreground text-sm">
            Live risk posture, OTP assurance, consent registry, privileged
            access, and retention controls.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => void refreshOverview()}
          disabled={refreshingOverview}
        >
          {refreshingOverview ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          Refresh KPIs
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SeverityCard
          title="Critical — open alerts"
          value={counts.critical}
          tone="critical"
        />
        <SeverityCard title="High — open alerts" value={counts.high} tone="high" />
        <SeverityCard
          title="Medium — open alerts"
          value={counts.medium}
          tone="medium"
        />
        <SeverityCard title="Low — open alerts" value={counts.low} tone="low" />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Alert volume (new, trailing 14 days)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {trend.length > 0 ? (
            <Sparkline trend={trend} />
          ) : (
            <p className="text-muted-foreground text-sm">
              Trend data will appear once alerts are recorded.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 lg:grid-cols-3">
        <MiniStat
          label="OTP sent (7d)"
          value={overview.otp_sent_last_7_days}
        />
        <MiniStat
          label="OTP failed (7d)"
          value={overview.otp_failed_last_7_days}
        />
        <MiniStat
          label="Auth failures (24h)"
          value={overview.auth_failures_last_24h}
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Recent suspicious signals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {overview.recent_suspicious_events.length === 0 ? (
              <li className="text-muted-foreground">No suspicious events.</li>
            ) : (
              overview.recent_suspicious_events.map((row) => (
                <li
                  key={row.id}
                  className="rounded-md border border-amber-200 bg-amber-50 p-2 dark:border-amber-900/40 dark:bg-amber-950/30"
                >
                  <div className="flex justify-between gap-2">
                    <span>
                      {row.action}
                      {row.organization?.name
                        ? ` · ${row.organization.name}`
                        : ""}
                    </span>
                    <span className="text-muted-foreground shrink-0">
                      {row.created_at ?? "—"}{" "}
                      {row.ip_address ? `· ${row.ip_address}` : ""}
                    </span>
                  </div>
                </li>
              ))
            )}
          </ul>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
        <TabsList variant="line" className="flex-wrap">
          <TabsTrigger value="alerts">Alerts</TabsTrigger>
          <TabsTrigger value="otp">OTP logs</TabsTrigger>
          <TabsTrigger value="consent">Consent</TabsTrigger>
          <TabsTrigger value="access">Access history</TabsTrigger>
          <TabsTrigger value="retention">Retention</TabsTrigger>
        </TabsList>

        <TabsContent value="alerts" className="mt-4">
          <AlertsTab canManage={canManage} />
        </TabsContent>
        <TabsContent value="otp" className="mt-4">
          <OtpLogsTab />
        </TabsContent>
        <TabsContent value="consent" className="mt-4">
          <ConsentTab canManage={canManage} />
        </TabsContent>
        <TabsContent value="access" className="mt-4">
          <AccessHistoryTab />
        </TabsContent>
        <TabsContent value="retention" className="mt-4">
          <RetentionTab canManage={canManage} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-4">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

function SeverityCard({
  title,
  value,
  tone,
}: {
  title: string;
  value: number;
  tone: "critical" | "high" | "medium" | "low";
}) {
  const toneClass =
    tone === "critical"
      ? "border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30"
      : tone === "high"
        ? "border-amber-200 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/25"
        : tone === "medium"
          ? "border-blue-200 bg-blue-50 dark:border-blue-900/40 dark:bg-blue-950/25"
          : "border-border bg-muted/40";

  return (
    <div className={`rounded-lg border p-4 ${toneClass}`}>
      <p className="text-muted-foreground text-xs">{title}</p>
      <p className="text-3xl font-semibold">{value}</p>
    </div>
  );
}

function AlertsTab({ canManage }: { canManage: boolean }) {
  const [items, setItems] = React.useState<PlatformComplianceAlert[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [severity, setSeverity] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [selected, setSelected] = React.useState<PlatformComplianceAlert | null>(
    null,
  );
  const [notes, setNotes] = React.useState<
    Array<{
      id: string;
      body: string;
      created_at: string | null;
      author: { id: string; name: string; email?: string | null } | null;
    }>
  >([]);
  const [noteDraft, setNoteDraft] = React.useState("");
  const [operators, setOperators] = React.useState<PlatformOperatorUser[]>([]);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [createTitle, setCreateTitle] = React.useState("");
  const [createDesc, setCreateDesc] = React.useState("");
  const [createSeverity, setCreateSeverity] = React.useState<
    "critical" | "high" | "medium" | "low"
  >("medium");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ per_page: "100" });
      if (severity) q.set("severity", severity);
      if (status) q.set("status", status);
      const data = await fetchEnvelope<{ items: PlatformComplianceAlert[] }>(
        `/api/platform/compliance/alerts?${q.toString()}`,
      );
      setItems(data.items);
    } catch (e) {
      toast.error(toUserMessage(e));
    } finally {
      setLoading(false);
    }
  }, [severity, status]);

  React.useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  React.useEffect(() => {
    if (!canManage) return;
    const id = setTimeout(() => {
      void (async () => {
        try {
          const data = await fetchEnvelope<{ items: PlatformOperatorUser[] }>(
            "/api/platform/operator-users?per_page=100",
          );
          setOperators(data.items);
        } catch {
          /* ignore — assign stays manual */
        }
      })();
    }, 0);
    return () => clearTimeout(id);
  }, [canManage]);

  const openDetail = async (alert: PlatformComplianceAlert) => {
    setSelected(alert);
    setNoteDraft("");
    try {
      const data = await fetchEnvelope<{
        items: Array<{
          id: string;
          body: string;
          created_at: string | null;
          author: {
            id: string;
            name: string;
            email?: string | null;
          } | null;
        }>;
      }>(`/api/platform/compliance/alerts/${alert.id}/notes`);
      setNotes(data.items);
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  };

  const patchAlert = async (
    alertId: string,
    body: Record<string, unknown>,
  ) => {
    try {
      await fetchEnvelope(`/api/platform/compliance/alerts/${alertId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      toast.success("Alert updated.");
      const q = new URLSearchParams({ per_page: "100" });
      if (severity) q.set("severity", severity);
      if (status) q.set("status", status);
      const data = await fetchEnvelope<{ items: PlatformComplianceAlert[] }>(
        `/api/platform/compliance/alerts?${q.toString()}`,
      );
      setItems(data.items);
      const row = data.items.find((a) => a.id === alertId);
      if (row && selected?.id === alertId) {
        setSelected(row);
        await openDetail(row);
      }
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  };

  const sendNote = async () => {
    if (!selected || !noteDraft.trim()) return;
    try {
      await fetchEnvelope(`/api/platform/compliance/alerts/${selected.id}/notes`, {
        method: "POST",
        body: JSON.stringify({ body: noteDraft.trim() }),
      });
      setNoteDraft("");
      toast.success("Note added.");
      await openDetail(selected);
      await load();
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  };

  const createAlert = async () => {
    if (!createTitle.trim()) {
      toast.error("Title is required.");
      return;
    }
    try {
      await fetchEnvelope(`/api/platform/compliance/alerts`, {
        method: "POST",
        body: JSON.stringify({
          title: createTitle.trim(),
          description: createDesc.trim() || undefined,
          severity: createSeverity,
        }),
      });
      toast.success("Alert created.");
      setCreateOpen(false);
      setCreateTitle("");
      setCreateDesc("");
      await load();
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="border-input bg-background h-9 rounded-md border px-2 text-sm"
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
        >
          <option value="">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          className="border-input bg-background h-9 rounded-md border px-2 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="investigating">Investigating</option>
          <option value="escalated">Escalated</option>
          <option value="resolved">Resolved</option>
        </select>
        {canManage ? (
          <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
            New alert
          </Button>
        ) : null}
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-muted-foreground flex items-center gap-2 p-6 text-sm">
              <Loader2 className="size-4 animate-spin" /> Loading alerts…
            </div>
          ) : items.length === 0 ? (
            <p className="text-muted-foreground p-6 text-sm">
              No alerts match your filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="p-3 font-medium">Title</th>
                    <th className="p-3 font-medium">Severity</th>
                    <th className="p-3 font-medium">Status</th>
                    <th className="p-3 font-medium">Tenant</th>
                    <th className="p-3 font-medium">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-muted/30 cursor-pointer border-b"
                      onClick={() => void openDetail(row)}
                    >
                      <td className="p-3">{row.title}</td>
                      <td className="p-3">
                        <Badge variant={severityBadgeVariant(row.severity)}>
                          {row.severity}
                        </Badge>
                      </td>
                      <td className="p-3 capitalize">{row.status.replace("_", " ")}</td>
                      <td className="p-3">
                        {row.organization?.name ?? "—"}
                      </td>
                      <td className="text-muted-foreground p-3">
                        {row.updated_at ?? row.created_at ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create compliance alert</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="ca-title">Title</Label>
              <Input
                id="ca-title"
                value={createTitle}
                onChange={(e) => setCreateTitle(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ca-sev">Severity</Label>
              <select
                id="ca-sev"
                className="border-input bg-background mt-1 h-9 w-full rounded-md border px-2 text-sm"
                value={createSeverity}
                onChange={(e) =>
                  setCreateSeverity(e.target.value as typeof createSeverity)
                }
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <Label htmlFor="ca-desc">Description</Label>
              <Textarea
                id="ca-desc"
                value={createDesc}
                onChange={(e) => setCreateDesc(e.target.value)}
                rows={4}
              />
            </div>
            <Button type="button" onClick={() => void createAlert()}>
              Create
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={selected !== null}
        onOpenChange={(o) => !o && setSelected(null)}
      >
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
          </DialogHeader>
          {selected ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant={severityBadgeVariant(selected.severity)}>
                  {selected.severity}
                </Badge>
                <Badge variant="outline">{selected.status}</Badge>
                {selected.rule_code ? (
                  <Badge variant="secondary">{selected.rule_code}</Badge>
                ) : null}
              </div>
              {selected.description ? (
                <p className="text-sm whitespace-pre-wrap">{selected.description}</p>
              ) : null}
              {canManage ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label>Status</Label>
                    <select
                      className="border-input bg-background mt-1 h-9 w-full rounded-md border px-2 text-sm"
                      value={selected.status}
                      onChange={(e) =>
                        void patchAlert(selected.id, { status: e.target.value })
                      }
                    >
                      <option value="open">Open</option>
                      <option value="investigating">Investigating</option>
                      <option value="escalated">Escalated</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                  <div>
                    <Label>Assign platform operator</Label>
                    <select
                      className="border-input bg-background mt-1 h-9 w-full rounded-md border px-2 text-sm"
                      value={selected.assigned_to?.id ?? ""}
                      onChange={(e) =>
                        void patchAlert(selected.id, {
                          assigned_platform_user_uuid: e.target.value || null,
                        })
                      }
                    >
                      <option value="">Unassigned</option>
                      {operators.map((op) => (
                        <option key={op.id} value={op.id}>
                          {op.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : null}

              <div>
                <Label className="text-sm font-medium">Investigation notes</Label>
                <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto text-sm">
                  {notes.length === 0 ? (
                    <li className="text-muted-foreground">No notes yet.</li>
                  ) : (
                    notes.map((n) => (
                      <li key={n.id} className="rounded-md border p-2">
                        <div className="text-muted-foreground flex justify-between text-xs">
                          <span>{n.author?.name ?? "Operator"}</span>
                          <span>{n.created_at ?? ""}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap">{n.body}</p>
                      </li>
                    ))
                  )}
                </ul>
                {canManage ? (
                  <div className="mt-2 flex gap-2">
                    <Textarea
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Add an internal note…"
                      rows={2}
                      className="flex-1"
                    />
                    <Button type="button" onClick={() => void sendNote()}>
                      Add
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OtpLogsTab() {
  const [items, setItems] = React.useState<PlatformAuditLogItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<"" | "failed" | "success">("");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ per_page: "75" });
      if (filter) q.set("result", filter);
      const data = await fetchEnvelope<{ items: PlatformAuditLogItem[] }>(
        `/api/platform/compliance/otp-logs?${q.toString()}`,
      );
      setItems(data.items);
    } catch (e) {
      toast.error(toUserMessage(e));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  React.useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  return (
    <div className="space-y-3">
      <select
        className="border-input bg-background h-9 rounded-md border px-2 text-sm"
        value={filter}
        onChange={(e) => setFilter(e.target.value as typeof filter)}
      >
        <option value="">All outcomes</option>
        <option value="failed">Failures / throttles</option>
        <option value="success">Verified</option>
      </select>
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-muted-foreground flex items-center gap-2 p-6 text-sm">
              <Loader2 className="size-4 animate-spin" /> Loading…
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="p-3 font-medium">When</th>
                    <th className="p-3 font-medium">Action</th>
                    <th className="p-3 font-medium">Severity</th>
                    <th className="p-3 font-medium">Summary</th>
                    <th className="p-3 font-medium">IP</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id} className="border-b">
                      <td className="text-muted-foreground p-3">
                        {row.created_at ?? "—"}
                      </td>
                      <td className="p-3 font-mono text-xs">{row.action}</td>
                      <td className="p-3">
                        <Badge variant="outline">{row.severity}</Badge>
                      </td>
                      <td className="max-w-md p-3">{row.summary ?? "—"}</td>
                      <td className="p-3">{row.ip_address ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ConsentTab({ canManage }: { canManage: boolean }) {
  const [items, setItems] = React.useState<
    Array<{
      id: string;
      consent_type: string;
      legal_version: string | null;
      created_at: string | null;
      revoked_at: string | null;
      organization: { id: string; name: string } | null;
      evidence_sha256: string | null;
    }>
  >([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchEnvelope<{ items: typeof items }>(
        "/api/platform/compliance/consent-records?per_page=100",
      );
      setItems(data.items);
    } catch (e) {
      toast.error(toUserMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const sync = async () => {
    try {
      const data = await fetchEnvelope<{ inserted: number }>(
        "/api/platform/compliance/consent-records/sync-from-audit",
        { method: "POST" },
      );
      toast.success(`Imported ${data.inserted} consent record(s).`);
      await load();
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  };

  const revoke = async (id: string) => {
    const reason = window.prompt("Revocation reason (optional)") ?? "";
    try {
      await fetchEnvelope(`/api/platform/compliance/consent-records/${id}/revoke`, {
        method: "PATCH",
        body: JSON.stringify({ reason: reason || null }),
      });
      toast.success("Consent revoked.");
      await load();
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  };

  return (
    <div className="space-y-3">
      {canManage ? (
        <Button type="button" variant="secondary" size="sm" onClick={() => void sync()}>
          Sync portal consents from audit trail
        </Button>
      ) : null}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-muted-foreground flex items-center gap-2 p-6 text-sm">
              <Loader2 className="size-4 animate-spin" /> Loading…
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="p-3 font-medium">Recorded</th>
                    <th className="p-3 font-medium">Tenant</th>
                    <th className="p-3 font-medium">Type</th>
                    <th className="p-3 font-medium">Version</th>
                    <th className="p-3 font-medium">Evidence</th>
                    <th className="p-3 font-medium">Status</th>
                    {canManage ? <th className="p-3 font-medium">Actions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id} className="border-b">
                      <td className="p-3">{row.created_at ?? "—"}</td>
                      <td className="p-3">{row.organization?.name ?? "—"}</td>
                      <td className="p-3">{row.consent_type}</td>
                      <td className="p-3">{row.legal_version ?? "—"}</td>
                      <td className="max-w-[140px] truncate font-mono text-xs">
                        {row.evidence_sha256 ?? "—"}
                      </td>
                      <td className="p-3">
                        {row.revoked_at ? (
                          <Badge variant="destructive">Revoked</Badge>
                        ) : (
                          <Badge variant="secondary">Active</Badge>
                        )}
                      </td>
                      {canManage ? (
                        <td className="p-3">
                          {!row.revoked_at ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => void revoke(row.id)}
                            >
                              Revoke
                            </Button>
                          ) : (
                            "—"
                          )}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AccessHistoryTab() {
  const [items, setItems] = React.useState<PlatformAuditLogItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [severity, setSeverity] = React.useState<
    "" | "info" | "warning" | "critical"
  >("");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ per_page: "75" });
      if (severity) q.set("severity", severity);
      const data = await fetchEnvelope<{ items: PlatformAuditLogItem[] }>(
        `/api/platform/compliance/access-history?${q.toString()}`,
      );
      setItems(data.items);
    } catch (e) {
      toast.error(toUserMessage(e));
    } finally {
      setLoading(false);
    }
  }, [severity]);

  React.useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  return (
    <div className="space-y-3">
      <select
        className="border-input bg-background h-9 rounded-md border px-2 text-sm"
        value={severity}
        onChange={(e) => setSeverity(e.target.value as typeof severity)}
      >
        <option value="">All severities</option>
        <option value="critical">Critical</option>
        <option value="warning">Warning</option>
        <option value="info">Info</option>
      </select>
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-muted-foreground flex items-center gap-2 p-6 text-sm">
              <Loader2 className="size-4 animate-spin" /> Loading…
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="p-3 font-medium">When</th>
                    <th className="p-3 font-medium">Severity</th>
                    <th className="p-3 font-medium">Action</th>
                    <th className="p-3 font-medium">Actor</th>
                    <th className="p-3 font-medium">Organization</th>
                    <th className="p-3 font-medium">Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id} className="border-b">
                      <td className="text-muted-foreground p-3">
                        {row.created_at ?? "—"}
                      </td>
                      <td className="p-3">
                        <Badge variant="outline">{row.severity}</Badge>
                      </td>
                      <td className="p-3 font-mono text-xs">{row.action}</td>
                      <td className="p-3">{row.actor_label ?? row.actor?.name ?? "—"}</td>
                      <td className="p-3">{row.organization?.name ?? "—"}</td>
                      <td className="max-w-md p-3">{row.summary ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function RetentionTab({ canManage }: { canManage: boolean }) {
  const [policies, setPolicies] = React.useState<
    Array<{
      id: string;
      name: string;
      action: string;
      retention_days: number;
      legal_hold: boolean;
      is_active: boolean;
      organization: { id: string; name: string } | null;
    }>
  >([]);
  const [jobs, setJobs] = React.useState<
    Array<{
      id: string;
      status: string;
      dry_run: boolean;
      records_matched: number;
      summary: string | null;
      created_at: string | null;
      policy: { id: string; name: string } | null;
    }>
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [name, setName] = React.useState("");
  const [days, setDays] = React.useState("2555");
  const [action, setAction] = React.useState<"notify" | "archive" | "delete">(
    "notify",
  );
  const [orgUuid, setOrgUuid] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [p, j] = await Promise.all([
        fetchEnvelope<{ items: typeof policies }>(
          "/api/platform/compliance/retention/policies",
        ),
        fetchEnvelope<{ items: typeof jobs }>(
          "/api/platform/compliance/retention/jobs?per_page=50",
        ),
      ]);
      setPolicies(p.items);
      setJobs(j.items);
    } catch (e) {
      toast.error(toUserMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const createPolicy = async () => {
    if (!name.trim()) {
      toast.error("Policy name is required.");
      return;
    }
    const retention_days = Number.parseInt(days, 10);
    if (!Number.isFinite(retention_days) || retention_days < 1) {
      toast.error("Retention days must be a positive number.");
      return;
    }
    try {
      await fetchEnvelope("/api/platform/compliance/retention/policies", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          retention_days,
          action,
          organization_uuid: orgUuid.trim() || null,
        }),
      });
      toast.success("Policy saved.");
      setName("");
      setOrgUuid("");
      await load();
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  };

  const simulate = async (id: string) => {
    try {
      const data = await fetchEnvelope<{
        matched_completed_requests: number;
        note?: string;
      }>(`/api/platform/compliance/retention/policies/${id}/simulate`, {
        method: "POST",
      });
      toast.message(
        `Matched ${data.matched_completed_requests} completed request(s).`,
        { description: data.note },
      );
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  };

  const enqueue = async (id: string, dry: boolean) => {
    try {
      await fetchEnvelope(`/api/platform/compliance/retention/policies/${id}/jobs`, {
        method: "POST",
        body: JSON.stringify({ dry_run: dry }),
      });
      toast.success(dry ? "Dry run logged." : "Execution logged.");
      await load();
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  };

  return (
    <div className="space-y-4">
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">New retention policy</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>Retention days</Label>
              <Input value={days} onChange={(e) => setDays(e.target.value)} />
            </div>
            <div>
              <Label>Action</Label>
              <select
                className="border-input bg-background mt-1 h-9 w-full rounded-md border px-2 text-sm"
                value={action}
                onChange={(e) =>
                  setAction(e.target.value as typeof action)
                }
              >
                <option value="notify">Notify</option>
                <option value="archive">Archive</option>
                <option value="delete">Delete</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <Label>Tenant UUID (optional)</Label>
              <Input
                placeholder="Scope to a single organization…"
                value={orgUuid}
                onChange={(e) => setOrgUuid(e.target.value)}
              />
            </div>
            <Button type="button" onClick={() => void createPolicy()}>
              Save policy
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Policies</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-muted-foreground flex items-center gap-2 p-6 text-sm">
              <Loader2 className="size-4 animate-spin" /> Loading…
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="p-3 font-medium">Name</th>
                    <th className="p-3 font-medium">Days</th>
                    <th className="p-3 font-medium">Action</th>
                    <th className="p-3 font-medium">Tenant</th>
                    <th className="p-3 font-medium">Flags</th>
                    {canManage ? (
                      <th className="p-3 font-medium">Operations</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {policies.map((p) => (
                    <tr key={p.id} className="border-b">
                      <td className="p-3">{p.name}</td>
                      <td className="p-3">{p.retention_days}</td>
                      <td className="p-3">{p.action}</td>
                      <td className="p-3">{p.organization?.name ?? "Template"}</td>
                      <td className="p-3">
                        {p.legal_hold ? (
                          <Badge variant="destructive">Legal hold</Badge>
                        ) : (
                          <Badge variant="outline">Standard</Badge>
                        )}{" "}
                        {!p.is_active ? (
                          <Badge variant="secondary">Inactive</Badge>
                        ) : null}
                      </td>
                      {canManage ? (
                        <td className="flex flex-wrap gap-1 p-3">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void simulate(p.id)}
                          >
                            Preview
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => void enqueue(p.id, true)}
                          >
                            Dry run
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void enqueue(p.id, false)}
                          >
                            Log execution
                          </Button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent retention jobs</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="p-3 font-medium">Created</th>
                  <th className="p-3 font-medium">Policy</th>
                  <th className="p-3 font-medium">Mode</th>
                  <th className="p-3 font-medium">Matched</th>
                  <th className="p-3 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id} className="border-b">
                    <td className="p-3">{job.created_at ?? "—"}</td>
                    <td className="p-3">{job.policy?.name ?? "—"}</td>
                    <td className="p-3">
                      {job.dry_run ? (
                        <Badge variant="secondary">Dry run</Badge>
                      ) : (
                        <Badge>Live</Badge>
                      )}
                    </td>
                    <td className="p-3">{job.records_matched}</td>
                    <td className="max-w-md p-3">{job.summary ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
