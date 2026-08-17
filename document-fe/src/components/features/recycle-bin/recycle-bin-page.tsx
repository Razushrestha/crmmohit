"use client";

import { format, parseISO } from "date-fns";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePurgeRecycleItem, useRecycleBinList, useRestoreRecycleItem } from "@/hooks/use-recycle-bin";
import { ApiError } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/api/schemas/auth";
import { AppPermission, userHasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type TypeFilter = "all" | "document_request" | "template";

function typeLabel(t: string): string {
  if (t === "document_request") return "Document request";
  if (t === "template") return "Checklist template";
  return t;
}

function whenLabel(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return format(parseISO(iso), "dd/MM/yyyy h:mm a");
  } catch {
    return "—";
  }
}

type Props = { user: AuthUser };

export function RecycleBinPage({ user }: Props) {
  const canPurge = userHasPermission(user, AppPermission.RecycleBinPurge);
  const [q, setQ] = React.useState("");
  const [type, setType] = React.useState<TypeFilter>("all");
  const [debouncedQ, setDebouncedQ] = React.useState("");
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => window.clearTimeout(id);
  }, [q]);
  React.useEffect(() => setPage(1), [debouncedQ, type]);

  const list = useRecycleBinList({
    q: debouncedQ,
    type,
    page,
    per_page: 20,
  });
  const restore = useRestoreRecycleItem();
  const purge = usePurgeRecycleItem();
  const data = list.data;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Recycle bin</h1>
        <p className="text-muted-foreground text-sm max-w-3xl">
          Items you delete (document requests and checklist templates) stay here for{" "}
          {data?.meta.retention_days ?? 60} days so you can restore them. After that they are
          removed automatically. Only administrators can permanently delete from this list.
        </p>
      </header>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <Input
          placeholder="Search by name, email, or ID"
          className="max-w-md"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Select
          value={type}
          onValueChange={(v) => setType(v as TypeFilter)}
        >
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="document_request">Document requests</SelectItem>
            <SelectItem value="template">Templates</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <section className="border-border overflow-x-auto rounded-lg border">
        {list.isLoading ? (
          <p className="text-muted-foreground p-6 text-sm">Loading…</p>
        ) : list.isError ? (
          <p className="text-destructive p-4 text-sm">
            {list.error instanceof ApiError ? list.error.message : "Could not load the recycle bin."}
          </p>
        ) : !data || data.items.length === 0 ? (
          <p className="text-muted-foreground p-6 text-sm">The recycle bin is empty.</p>
        ) : (
          <>
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-muted/30 border-b">
                <tr>
                  <th className="p-3 font-medium">Name</th>
                  <th className="p-3 font-medium">Type</th>
                  <th className="p-3 font-medium">Deleted by</th>
                  <th className="p-3 font-medium">Deleted at</th>
                  <th className="p-3 font-medium">Auto-remove after</th>
                  <th className="p-3 w-[1%] text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr
                    key={`${row.type}-${row.id}`}
                    className="border-b last:border-0"
                  >
                    <td className="p-3 max-w-sm align-top">
                      <p className="text-foreground leading-snug font-medium break-words">{row.name}</p>
                      <p className="text-muted-foreground mt-0.5 break-all text-xs">ID: {row.id}</p>
                    </td>
                    <td className="p-3 text-muted-foreground align-top text-xs sm:text-sm">
                      {typeLabel(row.type)}
                    </td>
                    <td className="p-3 align-top text-sm">
                      {row.deleted_by?.name ?? "—"}
                      {row.deleted_by?.email ? (
                        <span className="text-muted-foreground block break-all text-xs">
                          {row.deleted_by.email}
                        </span>
                      ) : null}
                    </td>
                    <td className="text-muted-foreground p-3 align-top text-xs sm:text-sm whitespace-nowrap">
                      {whenLabel(row.deleted_at)}
                    </td>
                    <td className="text-muted-foreground p-3 align-top text-xs sm:text-sm whitespace-nowrap">
                      {whenLabel(row.permanent_purge_at)}
                    </td>
                    <td className="p-3 align-top text-right">
                      <div className="flex flex-col items-end gap-1 sm:flex-row sm:justify-end sm:gap-1">
                        <Button
                          size="sm"
                          variant="default"
                          disabled={restore.isPending}
                          onClick={async () => {
                            if (!window.confirm("Restore this item? It will reappear in your workspace.")) {
                              return;
                            }
                            try {
                              await restore.mutateAsync({ type: row.type, id: row.id });
                            } catch (e) {
                              window.alert(
                                e instanceof ApiError
                                  ? e.message
                                  : "Restore failed. You may not have access.",
                              );
                            }
                          }}
                        >
                          Restore
                        </Button>
                        {canPurge ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-destructive/50 text-destructive hover:bg-destructive/10"
                            disabled={purge.isPending}
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  "Delete permanently? This cannot be undone. Files and data linked to this item may be removed.",
                                )
                              ) {
                                return;
                              }
                              try {
                                await purge.mutateAsync({ type: row.type, id: row.id });
                              } catch (e) {
                                window.alert(
                                  e instanceof ApiError
                                    ? e.message
                                    : "Permanent delete failed. You may not have access.",
                                );
                              }
                            }}
                          >
                            Delete
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div
              className={cn(
                "text-muted-foreground border-border/60 border-t",
                "flex flex-wrap items-center justify-between gap-2 p-3 text-sm",
              )}
            >
              <span>
                {data.meta.total} item{data.meta.total === 1 ? "" : "s"} · page {data.meta.current_page} of{" "}
                {data.meta.last_page}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= data.meta.last_page}
                  onClick={() => setPage((p) => Math.min(data.meta.last_page, p + 1))}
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
