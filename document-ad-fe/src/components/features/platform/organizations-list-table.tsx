"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/errors";
import { toUserMessage } from "@/lib/api/form-errors";
import { http } from "@/lib/api/http";
import type { PlatformOrganization } from "@/lib/api/schemas/platform";

type Props = {
  items: PlatformOrganization[];
  canDelete: boolean;
  /** Clears row selection when filters/pagination change (server navigation). */
  resetSelectionKey: string;
};

export function OrganizationsListTable({
  items,
  canDelete,
  resetSelectionKey,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [resetSelectionKey]);

  const idSet = useMemo(() => new Set(items.map((o) => o.id)), [items]);

  const toggleOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const visibleSelectedCount = useMemo(() => {
    let n = 0;
    for (const id of selectedIds) {
      if (idSet.has(id)) n += 1;
    }
    return n;
  }, [idSet, selectedIds]);

  const allVisibleSelected =
    items.length > 0 && items.every((o) => selectedIds.has(o.id));
  const someVisibleSelected = items.some((o) => selectedIds.has(o.id));
  const headerChecked: boolean | "indeterminate" =
    allVisibleSelected ? true : someVisibleSelected ? "indeterminate" : false;

  const toggleSelectAllVisible = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        for (const o of items) next.add(o.id);
      } else {
        for (const o of items) next.delete(o.id);
      }
      return next;
    });
  };

  const selectedOnPage = items.filter((o) => selectedIds.has(o.id));

  const runDelete = () => {
    const ids = selectedOnPage.map((o) => o.id);
    if (ids.length === 0) return;

    startTransition(async () => {
      try {
        const outcomes = await Promise.allSettled(
          ids.map((id) =>
            http<{ deleted: true }>(
              `/api/platform/organizations/${encodeURIComponent(id)}`,
              { method: "DELETE" },
            ),
          ),
        );

        const failed: { name: string; message: string }[] = [];
        let deleted = 0;
        outcomes.forEach((result, i) => {
          const name = selectedOnPage[i]?.name ?? ids[i] ?? "Organization";
          if (result.status === "fulfilled") {
            deleted += 1;
            return;
          }
          const reason = result.reason;
          const message =
            reason instanceof ApiError ? reason.message : toUserMessage(reason);
          failed.push({ name, message });
        });

        if (deleted > 0) {
          toast.success(
            deleted === 1
              ? "Deleted 1 organization."
              : `Deleted ${deleted} organizations.`,
          );
        }
        const firstFailure = failed[0];
        if (firstFailure !== undefined) {
          toast.error(
            failed.length === 1
              ? `${firstFailure.name}: ${firstFailure.message}`
              : `${failed.length} could not be deleted. First: ${firstFailure.name} — ${firstFailure.message}`,
          );
        }

        setConfirmOpen(false);
        setSelectedIds(new Set());
        router.refresh();
      } catch (e) {
        toast.error(toUserMessage(e));
      }
    });
  };

  return (
    <>
      {canDelete && visibleSelectedCount > 0 ? (
        <div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm">
          <span className="text-muted-foreground">
            {visibleSelectedCount} selected
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedIds(new Set())}
            disabled={pending}
          >
            Clear
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setConfirmOpen(true)}
            disabled={pending}
          >
            Delete selected
          </Button>
        </div>
      ) : null}

      <div className="border-border overflow-x-auto rounded border">
        <table className="w-full text-left text-sm">
          <thead className="border-border bg-muted/30 border-b">
            <tr>
              {canDelete ? (
                <th className="w-10 p-3 font-medium" scope="col">
                  <Checkbox
                    checked={headerChecked}
                    onCheckedChange={(v) => toggleSelectAllVisible(v === true)}
                    aria-label="Select all organizations on this page"
                  />
                </th>
              ) : null}
              <th className="p-3 font-medium">Name</th>
              <th className="p-3 font-medium">Slug</th>
              <th className="p-3 font-medium">Timezone</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3 font-medium">Plan</th>
              <th className="p-3 font-medium">Seats</th>
              <th className="p-3 font-medium">Health</th>
            </tr>
          </thead>
          <tbody>
            {items.map((o) => (
              <tr
                key={o.id}
                className="border-border/60 border-b last:border-0"
              >
                {canDelete ? (
                  <td className="p-3 align-middle">
                    <Checkbox
                      checked={selectedIds.has(o.id)}
                      onCheckedChange={(v) => toggleOne(o.id, v === true)}
                      aria-label={`Select ${o.name}`}
                    />
                  </td>
                ) : null}
                <td className="p-3">
                  <Link
                    className="text-primary hover:underline"
                    href={`/organizations/${o.id}`}
                  >
                    {o.name}
                  </Link>
                </td>
                <td className="text-muted-foreground p-3">{o.slug}</td>
                <td className="text-muted-foreground p-3">{o.timezone}</td>
                <td className="text-muted-foreground p-3">
                  <Badge variant="secondary">
                    {o.subscription_status ?? "trialing"}
                  </Badge>
                </td>
                <td className="text-muted-foreground p-3">
                  {o.subscription_plan ?? "—"}
                </td>
                <td className="text-muted-foreground p-3">
                  {o.team_member_limit ?? "∞"}
                </td>
                <td className="text-muted-foreground p-3">
                  {o.health_score ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete organizations?</DialogTitle>
            <DialogDescription>
              This archives the selected tenants ({selectedOnPage.length}). You
              cannot delete an organization that still has users—remove them
              first.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-40 list-inside list-disc overflow-y-auto text-sm">
            {selectedOnPage.map((o) => (
              <li key={o.id}>{o.name}</li>
            ))}
          </ul>
          <DialogFooter className="border-t-0 bg-transparent p-0 pt-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={runDelete}
              disabled={pending}
            >
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
