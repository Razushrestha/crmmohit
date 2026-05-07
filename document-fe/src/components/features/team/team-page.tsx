"use client";

import * as React from "react";
import { Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateTeamMember, useDeleteTeamMember, useTeam } from "@/hooks/use-team";
import { ApiError } from "@/lib/api/errors";
import { AppPermission, userHasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/lib/api/schemas/auth";

type Props = {
  user: AuthUser;
  /**
   * Used under Settings: smaller heading, no duplicate “Team” nav feel.
   */
  variant?: "page" | "settings";
};

export function TeamPage({ user, variant = "page" }: Props) {
  const canManage = userHasPermission(user, AppPermission.UsersManage);
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    const id = window.setTimeout(() => setDebounced(q), 250);
    return () => window.clearTimeout(id);
  }, [q]);
  React.useEffect(() => setPage(1), [debounced]);

  const query = useTeam({ q: debounced, page, per_page: 20 });
  const data = query.data;

  const create = useCreateTeamMember();
  const del = useDeleteTeamMember();
  const [draft, setDraft] = React.useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    password_confirmation: "",
    role: "broker",
  });

  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const isSettings = variant === "settings";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {isSettings ? (
            <>
              <h2 className="text-lg font-semibold tracking-tight">
                Team members
              </h2>
              <p className="text-muted-foreground text-sm">
                People who can sign in to this organisation. Search, invite, and
                set roles.{" "}
                <span className="text-foreground/80">
                  Removing someone revokes their access immediately.
                </span>
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
              <p className="text-muted-foreground text-sm">
                Manage internal users for this company.
              </p>
            </>
          )}
        </div>
      </header>

      <section className="flex items-center gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name/email"
          className="max-w-sm"
        />
      </section>

      {canManage ? (
        <section className="rounded-md border p-4">
          <h2 className="mb-3 text-sm font-medium">Add team member</h2>
          <form
            className="grid gap-2 md:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate(
                {
                  ...draft,
                  phone: draft.phone || undefined,
                  role: draft.role as "admin" | "broker" | "operations",
                },
                {
                  onSuccess: () => {
                    toast.success("Team member created.");
                    setDraft({
                      name: "",
                      email: "",
                      phone: "",
                      password: "",
                      password_confirmation: "",
                      role: "broker",
                    });
                  },
                  onError: (e) => toast.error(e instanceof ApiError ? e.message : "Create failed."),
                },
              );
            }}
          >
            <Input required placeholder="Name" value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
            <Input required type="email" placeholder="Email" value={draft.email} onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))} />
            <Input placeholder="Phone" value={draft.phone} onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))} />
            <Input required type="password" placeholder="Password" value={draft.password} onChange={(e) => setDraft((d) => ({ ...d, password: e.target.value }))} />
            <Input required type="password" placeholder="Confirm password" value={draft.password_confirmation} onChange={(e) => setDraft((d) => ({ ...d, password_confirmation: e.target.value }))} />
            <select
              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
              value={draft.role}
              onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value }))}
            >
              <option value="admin">Admin</option>
              <option value="broker">Broker</option>
              <option value="operations">Operations</option>
            </select>
            <div className="md:col-span-3">
              <Button type="submit" disabled={create.isPending}>
                <UserPlus className="size-4" aria-hidden /> Add member
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="rounded-md border">
        {query.isLoading ? (
          <p className="text-muted-foreground p-4 text-sm">Loading…</p>
        ) : query.isError ? (
          <p className="text-destructive p-4 text-sm">
            {query.error instanceof ApiError ? query.error.message : "Failed to load team."}
          </p>
        ) : (
          <>
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/30 border-b">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((m) => {
                  const role = m.roles[0] ?? "-";
                  return (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="p-3">{m.name}</td>
                      <td className="p-3 text-muted-foreground">{m.email}</td>
                      <td className="p-3"><span className="bg-muted rounded px-2 py-0.5 font-mono text-xs">{role}</span></td>
                      <td className="p-3">
                        {canManage ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={deletingId === m.id}
                            onClick={() => {
                              if (!window.confirm(`Remove ${m.name}?`)) return;
                              setDeletingId(m.id);
                              del.mutate(m.id, {
                                onSuccess: () => toast.success("Member removed."),
                                onError: (e) => toast.error(e instanceof ApiError ? e.message : "Delete failed."),
                                onSettled: () => setDeletingId(null),
                              });
                            }}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="text-muted-foreground flex items-center justify-between p-3 text-sm">
              <span>{data?.meta.total ?? 0} total · page {data?.meta.current_page ?? 1} of {data?.meta.last_page ?? 1}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button size="sm" variant="outline" disabled={page >= (data?.meta.last_page ?? 1)} onClick={() => setPage((p) => Math.min(data?.meta.last_page ?? 1, p + 1))}>Next</Button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
