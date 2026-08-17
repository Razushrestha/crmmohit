import Link from "next/link";
import { redirect } from "next/navigation";

import { OrganizationsListTable } from "@/components/features/platform/organizations-list-table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getSession } from "@/lib/auth/session";
import { platformApi } from "@/lib/api/platform.api";
import { ApiError } from "@/lib/api/errors";
import { buildListPageHref } from "@/lib/list-page-href";
import { canManagePlatformTenants, isPlatformReadOnly } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  searchParams: Promise<{
    page?: string;
    q?: string;
    subscription_status?: string;
    business_type?: string;
  }>;
};

export default async function OrganizationsListPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const qRaw = (sp.q ?? "").trim();
  const q = qRaw.length > 0 ? qRaw : undefined;
  const subscriptionStatus = (sp.subscription_status ?? "").trim() || undefined;
  const businessType = (sp.business_type ?? "").trim() || undefined;
  const exportParams = new URLSearchParams();
  if (q) exportParams.set("q", q);
  if (subscriptionStatus) exportParams.set("subscription_status", subscriptionStatus);
  if (businessType) exportParams.set("business_type", businessType);
  const exportHref = `/api/platform/organizations/export${
    exportParams.toString() ? `?${exportParams.toString()}` : ""
  }`;

  let data;
  let industries;
  let loadError: string | null = null;
  try {
    [data, industries] = await Promise.all([
      platformApi.list(session.token, {
        perPage: 50,
        page,
        q,
        subscriptionStatus,
        businessType,
      }),
      platformApi.listDocumentBlueprintIndustries(session.token),
    ]);
  } catch (e) {
    if (e instanceof ApiError) {
      loadError = `${e.message} (code ${e.code})`;
    } else {
      throw e;
    }
  }

  if (loadError !== null) {
    return <p className="text-destructive text-sm">{loadError}</p>;
  }
  if (data === undefined) {
    return (
      <p className="text-destructive text-sm">No data returned for organizations.</p>
    );
  }
  if (industries === undefined) {
    return <p className="text-destructive text-sm">Unable to load business types.</p>;
  }

  const selectableBusinessTypes = industries.items.filter(
    (i) => i.status === "active" && i.is_active,
  );

  return (
    <div className="space-y-4">
      {isPlatformReadOnly(session.user) ? (
        <Alert>
          <AlertTitle>Read-only access</AlertTitle>
          <AlertDescription>
            Your account can view the tenant directory but cannot use support
            impersonation. Ask a platform admin to grant{" "}
            <code className="text-foreground/90">platform.tenants.impersonate</code> if you
            need acting-as-tenant tools.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">All tenants</h1>
          <p className="text-muted-foreground text-sm">
            Search and monitor tenant plans, status, and health scores.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href={exportHref}>Export</a>
          </Button>
          {canManagePlatformTenants(session.user) ? (
            selectableBusinessTypes.length > 0 ? (
              <Button size="sm" asChild>
                <Link href="/organizations/new">New organization</Link>
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                disabled
                title="Add an active business type in Business registry before creating tenants."
              >
                New organization
              </Button>
            )
          ) : null}
        </div>
      </div>
      <form method="get" className="grid max-w-5xl gap-2 sm:grid-cols-5">
        <div className="min-w-0 space-y-1 sm:col-span-2">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="org-search"
          >
            Search
          </label>
          <Input
            id="org-search"
            name="q"
            type="search"
            defaultValue={sp.q ?? ""}
            placeholder="Name or slug"
            autoComplete="off"
          />
        </div>
        <div className="space-y-1">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="org-sub-status"
          >
            Status
          </label>
          <select
            id="org-sub-status"
            name="subscription_status"
            defaultValue={subscriptionStatus ?? ""}
            className="border-border bg-background h-9 w-full rounded-md border px-2 text-sm"
          >
            <option value="">All</option>
            <option value="trialing">Trialing</option>
            <option value="active">Active</option>
            <option value="past_due">Past due</option>
            <option value="canceled">Canceled</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
        <div className="space-y-1">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="org-business-type"
          >
            Vertical
          </label>
          <select
            id="org-business-type"
            name="business_type"
            defaultValue={businessType ?? ""}
            className="border-border bg-background h-9 w-full rounded-md border px-2 text-sm"
          >
            <option value="">All</option>
            {industries.items.map((item) => (
              <option key={item.id} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="secondary" size="sm" className="w-fit">
          Apply
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/organizations">Reset</Link>
        </Button>
      </form>
      <p className="text-muted-foreground text-sm">
        {data.meta.total} total · page {data.meta.current_page} of{" "}
        {data.meta.last_page}
      </p>
      <OrganizationsListTable
        items={data.items}
        canDelete={canManagePlatformTenants(session.user)}
        resetSelectionKey={`${page}:${q ?? ""}:${subscriptionStatus ?? ""}:${businessType ?? ""}`}
      />
      <div className="flex justify-between text-sm">
        {data.meta.current_page > 1 ? (
          <Link
            className="text-primary"
            href={buildListPageHref("/organizations", {
              page: data.meta.current_page - 1,
              q,
              subscription_status: subscriptionStatus,
              business_type: businessType,
            })}
          >
            ← Previous
          </Link>
        ) : (
          <span className="text-muted-foreground" />
        )}
        {data.meta.current_page < data.meta.last_page ? (
          <Link
            className="text-primary"
            href={buildListPageHref("/organizations", {
              page: data.meta.current_page + 1,
              q,
              subscription_status: subscriptionStatus,
              business_type: businessType,
            })}
          >
            Next →
          </Link>
        ) : null}
      </div>
    </div>
  );
}
