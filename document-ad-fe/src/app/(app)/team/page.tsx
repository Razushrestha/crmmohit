import Link from "next/link";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth/session";
import { platformApi } from "@/lib/api/platform.api";
import { ApiError } from "@/lib/api/errors";
import { Button } from "@/components/ui/button";
import { PlatformInviteAdminDialog } from "@/components/features/platform/platform-invite-admin-dialog";
import { PlatformTeamRbacMatrix } from "@/components/features/platform/platform-team-rbac-matrix";
import { Input } from "@/components/ui/input";
import { buildListPageHref } from "@/lib/list-page-href";
import {
  AppPermission,
  canManagePlatformOperators,
  userHasPermission,
} from "@/lib/permissions";

type Props = {
  searchParams: Promise<{ page?: string; q?: string }>;
};

export default async function PlatformTeamPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!userHasPermission(session.user, AppPermission.PlatformOperatorsView)) {
    redirect("/forbidden");
  }
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const qRaw = (sp.q ?? "").trim();
  const q = qRaw.length > 0 ? qRaw : undefined;

  let data;
  let loadError: string | null = null;
  try {
    data = await platformApi.listOperatorUsers(session.token, {
      perPage: 50,
      page,
      q,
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Platform team</h1>
        {canManagePlatformOperators(session.user) ? (
          <PlatformInviteAdminDialog />
        ) : null}
      </div>
      <PlatformTeamRbacMatrix />
      <form method="get" className="flex max-w-md flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <label
            className="text-muted-foreground text-xs font-medium"
            htmlFor="team-search"
          >
            Search
          </label>
          <Input
            id="team-search"
            name="q"
            type="search"
            defaultValue={sp.q ?? ""}
            placeholder="Name or email"
            autoComplete="off"
          />
        </div>
        <Button type="submit" variant="secondary" size="sm">
          Apply
        </Button>
      </form>
      <p className="text-muted-foreground text-sm">
        {data.meta.total} account{data.meta.total === 1 ? "" : "s"} with
        platform access · page {data.meta.current_page} of {data.meta.last_page}
      </p>
      <div className="border-border overflow-x-auto rounded border">
        <table className="w-full text-left text-sm">
          <thead className="border-border bg-muted/30 border-b">
            <tr>
              <th className="p-3 font-medium">Name</th>
              <th className="p-3 font-medium">Email</th>
              <th className="p-3 font-medium">Role</th>
              <th className="p-3 font-medium">Last active</th>
              <th className="p-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((u) => (
              <tr
                key={u.id}
                className="border-border/60 border-b last:border-0"
              >
                <td className="p-3 font-medium">
                  <Link
                    className="text-primary hover:underline"
                    href={`/team/${u.id}`}
                  >
                    {u.name}
                  </Link>
                </td>
                <td className="text-muted-foreground p-3">{u.email}</td>
                <td className="p-3">
                  <span className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">
                    {(u.roles[0] ?? "platform_viewer").replace(/_/g, " ")}
                  </span>
                </td>
                <td className="text-muted-foreground p-3 text-xs">
                  {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : "Never"}
                </td>
                <td className="p-3">
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/team/${u.id}`}>Manage</Link>
                  </Button>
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
            href={buildListPageHref("/team", {
              page: data.meta.current_page - 1,
              q,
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
            href={buildListPageHref("/team", {
              page: data.meta.current_page + 1,
              q,
            })}
          >
            Next →
          </Link>
        ) : null}
      </div>
    </div>
  );
}
