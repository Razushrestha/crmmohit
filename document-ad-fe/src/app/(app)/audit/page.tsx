import Link from "next/link";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth/session";
import { platformApi } from "@/lib/api/platform.api";
import { ApiError } from "@/lib/api/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildListPageHref } from "@/lib/list-page-href";
import { AppPermission, userHasPermission } from "@/lib/permissions";

type Props = {
  searchParams: Promise<{
    page?: string;
    action?: string;
    actor?: string;
    severity?: "info" | "warning" | "critical";
    date_from?: string;
    date_to?: string;
    organization?: string;
  }>;
};

export default async function PlatformAuditPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!userHasPermission(session.user, AppPermission.PlatformAuditView)) {
    redirect("/forbidden");
  }
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const actionFilter = (sp.action ?? "").trim() || undefined;
  const actorFilter = (sp.actor ?? "").trim() || undefined;
  const severityFilter =
    sp.severity && ["info", "warning", "critical"].includes(sp.severity)
      ? sp.severity
      : undefined;
  const dateFrom = (sp.date_from ?? "").trim() || undefined;
  const dateTo = (sp.date_to ?? "").trim() || undefined;
  const orgFilter = (sp.organization ?? "").trim() || undefined;

  let data;
  let loadError: string | null = null;
  try {
    data = await platformApi.listAuditLogs(session.token, {
      perPage: 50,
      page,
      action: actionFilter,
      actor: actorFilter,
      severity: severityFilter,
      dateFrom,
      dateTo,
      organization: orgFilter,
    });
  } catch (e) {
    if (e instanceof ApiError) {
      loadError = `${e.message} (${e.code})`;
    } else {
      throw e;
    }
  }

  if (loadError) {
    return <p className="text-destructive text-sm">{loadError}</p>;
  }
  if (!data) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <p className="text-muted-foreground text-sm max-w-3xl">
        Platform-wide, chronological list of who did what, when. Expand technical fields when you need
        the raw action key, state snapshots, IP, and browser.
      </p>
      <form
        method="get"
        className="grid max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <div className="space-y-1">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="audit-action"
          >
            Action
          </label>
          <Input
            id="audit-action"
            name="action"
            type="search"
            defaultValue={sp.action ?? ""}
            placeholder="Exact action key"
            autoComplete="off"
          />
        </div>
        <div className="space-y-1">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="audit-actor"
          >
            Actor
          </label>
          <Input
            id="audit-actor"
            name="actor"
            type="search"
            defaultValue={sp.actor ?? ""}
            placeholder="Actor name or email"
            autoComplete="off"
          />
        </div>
        <div className="space-y-1">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="audit-severity"
          >
            Severity
          </label>
          <select
            id="audit-severity"
            name="severity"
            defaultValue={sp.severity ?? ""}
            className="border-border bg-background h-9 w-full rounded-md border px-3 text-sm"
          >
            <option value="">All severities</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div className="space-y-1">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="audit-date-from"
          >
            Date from
          </label>
          <Input
            id="audit-date-from"
            name="date_from"
            type="date"
            defaultValue={sp.date_from ?? ""}
          />
        </div>
        <div className="space-y-1">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="audit-date-to"
          >
            Date to
          </label>
          <Input
            id="audit-date-to"
            name="date_to"
            type="date"
            defaultValue={sp.date_to ?? ""}
          />
        </div>
        <div className="space-y-1">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="audit-org"
          >
            Organization
          </label>
          <Input
            id="audit-org"
            name="organization"
            type="search"
            defaultValue={sp.organization ?? ""}
            placeholder="Organization UUID"
            autoComplete="off"
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-2">
          <Button type="submit" variant="secondary" size="sm">
            Apply filters
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link
              href={buildListPageHref("/api/platform/audit/export", {
                action: actionFilter,
                actor: actorFilter,
                severity: severityFilter,
                date_from: dateFrom,
                date_to: dateTo,
                organization: orgFilter,
              })}
            >
              Export CSV
            </Link>
          </Button>
        </div>
      </form>
      <p className="text-muted-foreground text-sm">
        {data.meta.total} event{data.meta.total === 1 ? "" : "s"} · page{" "}
        {data.meta.current_page} of {data.meta.last_page}
      </p>
      <div className="border-border overflow-x-auto rounded border">
        <table className="w-full text-left text-sm">
          <thead className="border-border bg-muted/30 border-b">
            <tr>
              <th className="p-3 font-medium">Time</th>
              <th className="p-3 font-medium">Event</th>
              <th className="p-3 font-medium">Severity</th>
              <th className="p-3 font-medium">Who</th>
              <th className="p-3 font-medium">Organization</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((row) => (
              <tr
                key={row.id}
                className="border-border/60 border-b last:border-0"
              >
                <td className="text-muted-foreground whitespace-nowrap p-3 align-top text-xs">
                  {row.created_at ? new Date(row.created_at).toLocaleString() : "—"}
                </td>
                <td className="p-3 align-top text-sm leading-snug max-w-2xl">
                  <p>{row.summary ?? "—"}</p>
                  <p className="text-muted-foreground font-mono mt-1.5 break-all text-[10px]">
                    {row.action}
                  </p>
                  {(row.ip_address || row.user_agent) && (
                    <p className="text-muted-foreground mt-1 text-xs">
                      {row.ip_address ? <span>IP: {row.ip_address} </span> : null}
                    </p>
                  )}
                </td>
                <td className="p-3 align-top">
                  <span
                    className={`inline-flex rounded px-2 py-0.5 text-xs font-semibold ${
                      row.severity === "critical"
                        ? "bg-red-100 text-red-700"
                        : row.severity === "warning"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {row.severity}
                  </span>
                </td>
                <td className="p-3 align-top">
                  <span className="font-medium">{row.actor_label ?? row.actor?.name ?? "—"}</span>
                  {row.actor?.email ? (
                    <span className="text-muted-foreground block text-xs break-all">
                      {row.actor.email}
                    </span>
                  ) : null}
                </td>
                <td className="p-3 align-top">
                  {row.organization?.name ?? "—"}{" "}
                  {row.organization?.id ? (
                    <span className="text-muted-foreground text-xs">
                      ({row.organization.id.slice(0, 8)}…)
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="text-muted-foreground flex justify-between text-sm">
        {data.meta.current_page > 1 ? (
          <Link
            className="text-primary"
            href={buildListPageHref("/audit", {
              page: data.meta.current_page - 1,
              action: actionFilter,
              actor: actorFilter,
              severity: severityFilter,
              date_from: dateFrom,
              date_to: dateTo,
              organization: orgFilter,
            })}
          >
            ← Previous
          </Link>
        ) : (
          <span />
        )}
        {data.meta.current_page < data.meta.last_page ? (
          <Link
            className="text-primary"
            href={buildListPageHref("/audit", {
              page: data.meta.current_page + 1,
              action: actionFilter,
              actor: actorFilter,
              severity: severityFilter,
              date_from: dateFrom,
              date_to: dateTo,
              organization: orgFilter,
            })}
          >
            Next →
          </Link>
        ) : null}
      </div>
    </div>
  );
}
