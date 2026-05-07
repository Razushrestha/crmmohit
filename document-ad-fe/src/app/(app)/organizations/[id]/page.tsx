import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TenantActionsPanel } from "@/components/features/platform/tenant-actions-panel";
import { getSession } from "@/lib/auth/session";
import { platformApi } from "@/lib/api/platform.api";
import { ApiError } from "@/lib/api/errors";
import { env } from "@/lib/env";
import {
  canImpersonateTenant,
  canManagePlatformTenants,
  userHasPermission,
  AppPermission,
} from "@/lib/permissions";

type Props = { params: Promise<{ id: string }> };

export default async function OrganizationDetailPage({ params }: Props) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  const { id } = await params;

  let o;
  try {
    o = await platformApi.get(session.token, id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      notFound();
    }
    if (e instanceof ApiError) {
      return <p className="text-destructive text-sm">{e.message}</p>;
    }
    throw e;
  }

  const canManage = canManagePlatformTenants(session.user);
  const canImpersonate = canImpersonateTenant(session.user);
  const canViewAudit = userHasPermission(session.user, AppPermission.PlatformAuditView);
  const [audit, users, documents] = await Promise.all([
    canViewAudit
      ? platformApi.listAuditLogs(session.token, {
          perPage: 25,
          page: 1,
          organization: o.id,
        }).catch(() => null)
      : Promise.resolve(null),
    platformApi.getOrganizationUsers(session.token, o.id).catch(() => null),
    platformApi.getOrganizationDocuments(session.token, o.id).catch(() => null),
  ]);
  const healthScore = o.health_score ?? 0;
  const healthBars = [
    { label: "Login frequency", value: Math.max(10, Math.min(100, healthScore + 4)) },
    { label: "Doc processing", value: Math.max(10, Math.min(100, healthScore + 2)) },
    { label: "Payment status", value: o.subscription_status === "past_due" ? 56 : 100 },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/organizations">Back</Link>
          </Button>
          <h1 className="text-2xl font-semibold">{o.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          {canManage ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/organizations/${o.id}/edit`}>Edit</Link>
            </Button>
          ) : null}
          {canImpersonate && env.NEXT_PUBLIC_TENANT_APP_URL ? (
            <Button size="sm" asChild>
              <a href={env.NEXT_PUBLIC_TENANT_APP_URL} target="_blank" rel="noreferrer">
                Open tenant app
              </a>
            </Button>
          ) : null}
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="subscription">Subscription</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="audit">Audit log</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 xl:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Profile</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <ProfileRow label="Legal name" value={o.name} />
                  <ProfileRow label="Subdomain" value={o.slug} />
                  <ProfileRow label="Industry" value={o.business_type ?? "other"} />
                  <ProfileRow label="Region" value={o.timezone} />
                  <ProfileRow label="Timezone" value={o.timezone} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Health score breakdown</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="grid size-16 place-items-center rounded-full border-4 border-emerald-500 text-xl font-semibold text-emerald-600">
                      {healthScore}
                    </div>
                    <div className="text-sm">
                      <p className="font-medium">Tenant health score</p>
                      <p className="text-muted-foreground">Calculated from activity and billing signals</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {healthBars.map((bar) => (
                      <div key={bar.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span>{bar.label}</span>
                          <span>{bar.value}%</span>
                        </div>
                        <div className="bg-muted h-2 rounded-full">
                          <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${bar.value}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Recent activity</CardTitle>
              </CardHeader>
              <CardContent>
                {audit?.items.length ? (
                  <ul className="space-y-2 text-sm">
                    {audit.items.slice(0, 6).map((row) => (
                      <li key={row.id} className="rounded-md border p-2">
                        <p className="font-medium">{row.summary ?? row.action}</p>
                        <p className="text-muted-foreground text-xs">
                          {row.created_at ? new Date(row.created_at).toLocaleString() : "—"} {row.actor?.name ? `· ${row.actor.name}` : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-sm">No recent activity.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <OrgStatusPanel o={o} canManage={canManage} />
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Tenant users ({users?.meta.total ?? 0})</CardTitle>
            </CardHeader>
            <CardContent>
              {users?.items.length ? (
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted/30 border-b">
                      <tr>
                        <th className="p-2">Name</th>
                        <th className="p-2">Email</th>
                        <th className="p-2">Role</th>
                        <th className="p-2">Last login</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.items.map((u) => (
                        <tr key={u.id} className="border-b last:border-0">
                          <td className="p-2">{u.name}</td>
                          <td className="p-2 text-muted-foreground">{u.email}</td>
                          <td className="p-2">{u.roles[0] ?? "—"}</td>
                          <td className="p-2 text-muted-foreground">
                            {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : "Never"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">No users found for this tenant.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Total requests" value={String(documents?.kpis.total_requests ?? 0)} />
            <StatCard label="Active requests" value={String(documents?.kpis.active_requests ?? 0)} />
            <StatCard label="Overdue requests" value={String(documents?.kpis.overdue_requests ?? 0)} />
            <StatCard label="Total docs" value={String(documents?.kpis.total_documents ?? 0)} />
            <StatCard label="Approved docs" value={String(documents?.kpis.approved_documents ?? 0)} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Recent document requests</CardTitle>
            </CardHeader>
            <CardContent>
              {documents?.recent_requests.length ? (
                <ul className="space-y-2">
                  {documents.recent_requests.map((r) => (
                    <li key={r.id} className="rounded-md border p-2 text-sm">
                      <p className="font-medium">{r.primary_applicant_name ?? "Applicant"} · {r.template_name ?? "Manual"}</p>
                      <p className="text-muted-foreground text-xs">
                        {r.state} · {r.updated_at ? new Date(r.updated_at).toLocaleString() : "—"}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-sm">No document requests for this tenant yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscription" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Subscription details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <ProfileRow label="Plan" value={o.subscription_plan ?? "unassigned"} />
              <ProfileRow label="Status" value={o.subscription_status ?? "trialing"} />
              <ProfileRow label="Billing cycle" value={o.billing_cycle ?? "monthly"} />
              <ProfileRow
                label="MRR"
                value={
                  typeof o.plan_monthly_price_cents === "number"
                    ? (o.plan_monthly_price_cents / 100).toLocaleString(undefined, { style: "currency", currency: "AUD" })
                    : "—"
                }
              />
              <div className="pt-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/organizations/${o.id}/edit`}>Edit subscription</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Tenant settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <ProfileRow label="Timezone" value={o.timezone} />
              <ProfileRow label="Retention profile" value={o.retention_profile ?? "standard"} />
              <ProfileRow label="Business type" value={o.business_type ?? "other"} />
              <ProfileRow label="Team member limit" value={o.team_member_limit ? String(o.team_member_limit) : "—"} />
              <div className="pt-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/organizations/${o.id}/edit`}>Edit settings</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Organization audit log</CardTitle>
            </CardHeader>
            <CardContent>
              {audit?.items.length ? (
                <ul className="space-y-2 text-sm">
                  {audit.items.map((row) => (
                    <li key={row.id} className="rounded-md border p-2">
                      <p className="font-medium">{row.summary ?? row.action}</p>
                      <p className="text-muted-foreground text-xs">
                        {row.created_at ? new Date(row.created_at).toLocaleString() : "—"} {row.actor?.name ? `· ${row.actor.name}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-sm">No audit events for this organization.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="space-y-1 p-3">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="text-lg font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

function OrgStatusPanel({
  o,
  canManage,
}: {
  o: Awaited<ReturnType<typeof platformApi.get>>;
  canManage: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Status</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div>
          <Badge variant="secondary">{o.subscription_status ?? "trialing"}</Badge>
          <p className="text-muted-foreground mt-1 text-xs">
            Since {o.subscribed_at ?? o.created_at ?? "—"}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-muted-foreground text-xs uppercase">Quick stats</p>
          <ProfileRow
            label="MRR"
            value={
              typeof o.plan_monthly_price_cents === "number"
                ? `${(o.plan_monthly_price_cents / 100).toLocaleString(undefined, {
                    style: "currency",
                    currency: "AUD",
                  })}/mo`
                : "—"
            }
          />
          <ProfileRow label="Users" value={o.team_member_limit ? `${o.team_member_limit}/10 seats` : "—"} />
          <ProfileRow label="Business type" value={o.business_type ?? "other"} />
        </div>

        <div className="space-y-2">
          <p className="text-muted-foreground text-xs uppercase">Actions</p>
          <TenantActionsPanel
            organizationId={o.id}
            organizationName={o.name}
            canManage={canManage}
            isSuspended={o.subscription_status === "suspended"}
          />
        </div>
      </CardContent>
    </Card>
  );
}
