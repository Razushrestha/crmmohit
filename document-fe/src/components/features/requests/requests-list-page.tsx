"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Archive, ChevronDown, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useBulkTransition, useRequests } from "@/hooks/use-requests";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";
import type { AuthUser } from "@/lib/api/schemas/auth";
import type { RequestStateValue } from "@/lib/api/schemas/requests";
import { AppPermission, userHasPermission } from "@/lib/permissions";
import { REQUEST_STATES } from "@/lib/requests/state";

import { RequestsTable } from "./requests-table";

type Props = { user: AuthUser };

const FILTER_CHOICES: Array<{ value: RequestStateValue | "all"; label: string }> = [
  { value: "all", label: "All requests" },
  { value: "draft", label: "Drafts" },
  { value: "sent", label: "Sent" },
  { value: "in_progress", label: "In progress" },
  { value: "awaiting_review", label: "Awaiting review" },
  { value: "completed", label: "Completed" },
  { value: "rejected", label: "Rejected" },
  { value: "expired", label: "Expired" },
  { value: "archived", label: "Archived" },
];

export function RequestsListPage({ user }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const canCreate = userHasPermission(user, AppPermission.RequestsCreate);
  const canBulk = userHasPermission(user, AppPermission.RequestsUpdate);
  const canDelete = user.roles.includes("admin");
  const bulk = useBulkTransition();
  const [selected, setSelected] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [reminderOpen, setReminderOpen] = React.useState(false);
  const [reminderChannels, setReminderChannels] = React.useState<Array<"email" | "sms">>(["email"]);
  const [bulkReminderPending, setBulkReminderPending] = React.useState(false);
  const [bulkDeletePending, setBulkDeletePending] = React.useState(false);

  const toggleRow = React.useCallback((id: string) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);

  const archiveSelected = React.useCallback(async () => {
    const uuids = Array.from(selected);
    if (uuids.length === 0) return;
    try {
      const res = await bulk.mutateAsync({
        uuids,
        target: "archived",
      });
      setSelected(new Set());
      if (res.failed.length > 0) {
        toast.error(
          `Archived ${res.succeeded.length}; ${res.failed.length} could not be moved.`,
        );
      } else {
        toast.success(
          uuids.length === 1
            ? "Request archived."
            : `${res.succeeded.length} requests archived.`,
        );
      }
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : "Bulk action failed.",
      );
    }
  }, [bulk, selected]);

  const unarchiveSelected = React.useCallback(async () => {
    const uuids = Array.from(selected);
    if (uuids.length === 0) return;
    try {
      const res = await bulk.mutateAsync({
        uuids,
        target: "draft",
      });
      setSelected(new Set());
      if (res.failed.length > 0) {
        toast.error(
          `Unarchived ${res.succeeded.length}; ${res.failed.length} could not be moved.`,
        );
      } else {
        toast.success(
          uuids.length === 1
            ? "Request unarchived."
            : `${res.succeeded.length} requests unarchived.`,
        );
      }
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : "Bulk action failed.",
      );
    }
  }, [bulk, selected]);

  const sendReminderSelected = React.useCallback(async () => {
    const uuids = Array.from(selected);
    if (uuids.length === 0) return;
    setBulkReminderPending(true);
    try {
      const results = await Promise.allSettled(
        uuids.map((uuid) =>
          http<{ sent: boolean }>(`/api/requests/${uuid}/send-reminder`, {
            method: "POST",
            body: { channels: reminderChannels },
          }),
        ),
      );
      const succeeded = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.length - succeeded;
      if (failed > 0) {
        toast.error(`Reminders sent to ${succeeded}; ${failed} failed.`);
      } else {
        toast.success(
          succeeded === 1 ? "Reminder sent." : `Reminders sent to ${succeeded} requests.`,
        );
      }
      setReminderOpen(false);
      setSelected(new Set());
      router.refresh();
    } finally {
      setBulkReminderPending(false);
    }
  }, [reminderChannels, router, selected]);

  const deleteSelected = React.useCallback(async () => {
    const uuids = Array.from(selected);
    if (uuids.length === 0) return;
    setBulkDeletePending(true);
    try {
      const results = await Promise.allSettled(
        uuids.map((uuid) =>
          http<{ deleted: boolean }>(`/api/requests/${uuid}`, { method: "DELETE" }),
        ),
      );
      const succeeded = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.length - succeeded;
      if (failed > 0) {
        toast.error(`Deleted ${succeeded}; ${failed} failed.`);
      } else {
        toast.success(
          succeeded === 1 ? "Request deleted." : `${succeeded} requests deleted.`,
        );
      }
      setSelected(new Set());
      router.refresh();
    } finally {
      setBulkDeletePending(false);
    }
  }, [router, selected]);

  const initialFilter = (searchParams.get("state") as RequestStateValue | null) ?? "all";
  const initialQ = searchParams.get("q") ?? "";
  const initialPage = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const [filter, setFilter] = React.useState<RequestStateValue | "all">(
    FILTER_CHOICES.some((c) => c.value === initialFilter) ? initialFilter : "all",
  );
  const [search, setSearch] = React.useState(initialQ);
  const [debounced, setDebounced] = React.useState("");
  const [page, setPage] = React.useState(initialPage);

  React.useEffect(() => {
    const id = window.setTimeout(() => setDebounced(search), 250);
    return () => window.clearTimeout(id);
  }, [search]);

  React.useEffect(() => {
    setPage(1);
  }, [filter, debounced]);

  React.useEffect(() => {
    setSelected(new Set());
  }, [filter, page, debounced]);

  React.useEffect(() => {
    const p = new URLSearchParams(searchParams.toString());
    if (filter === "all") p.delete("state");
    else p.set("state", filter);
    const q = debounced.trim();
    if (q.length === 0) p.delete("q");
    else p.set("q", q);
    if (page <= 1) p.delete("page");
    else p.set("page", String(page));
    const next = p.toString();
    const current = searchParams.toString();
    if (next === current) return;
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [debounced, filter, page, pathname, router, searchParams]);

  const query = useRequests({
    state: filter,
    q: debounced.trim() ? debounced.trim() : undefined,
    page,
  });

  // Quick counts by state — used for empty-state CTA copy.
  const totalByState = React.useMemo(() => {
    const data = query.data?.items ?? [];
    return REQUEST_STATES.reduce(
      (acc, s) => {
        acc[s.value] = data.filter((r) => r.state.value === s.value).length;
        return acc;
      },
      {} as Record<RequestStateValue, number>,
    );
  }, [query.data]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Requests</h1>
          <p className="text-muted-foreground text-sm">
            Outstanding and historical document collections for your applicants.
          </p>
        </div>

        {canCreate ? (
          <Button asChild>
            <Link href="/requests/new">
              <Plus aria-hidden />
              New request
            </Link>
          </Button>
        ) : null}
      </header>

      <section
        aria-label="Filters"
        className="flex flex-wrap items-center gap-3"
      >
        <div className="relative w-full max-w-sm">
          <Search
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search applicant, email, or template"
            className="pl-9"
            aria-label="Search requests"
          />
        </div>

        <Select
          value={filter}
          onValueChange={(value) =>
            setFilter(value as RequestStateValue | "all")
          }
        >
          <SelectTrigger className="w-[200px]" aria-label="Filter by state">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTER_CHOICES.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
                {c.value !== "all" && totalByState[c.value] !== undefined ? (
                  <span className="text-muted-foreground ml-2">
                    {totalByState[c.value]}
                  </span>
                ) : null}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </section>

      {canBulk && selected.size > 0 ? (
        <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
          <span>
            {selected.size} selected
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="secondary">
                  Actions
                  <ChevronDown className="size-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setReminderOpen(true)}>
                  Send reminder
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={bulk.isPending}
                  onSelect={() => {
                    void archiveSelected();
                  }}
                >
                  <Archive aria-hidden className="size-4" />
                  Archive
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={bulk.isPending}
                  onSelect={() => {
                    void unarchiveSelected();
                  }}
                >
                  <RotateCcw aria-hidden className="size-4" />
                  Unarchive
                </DropdownMenuItem>
                {canDelete ? (
                  <DropdownMenuItem
                    disabled={bulkDeletePending}
                    onSelect={() => {
                      void deleteSelected();
                    }}
                  >
                    <Trash2 aria-hidden className="size-4" />
                    Delete
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      ) : null}

      <RequestsTable
        query={query}
        canCreate={canCreate}
        canBulk={canBulk}
        selected={selected}
        onToggle={toggleRow}
      />
      {query.data ? (
        <div className="text-muted-foreground flex items-center justify-between text-sm">
          <span>
            {query.data.meta.total} total · page {query.data.meta.current_page} of{" "}
            {query.data.meta.last_page}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={query.data.meta.current_page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={query.data.meta.current_page >= query.data.meta.last_page}
              onClick={() =>
                setPage((p) =>
                  Math.min(query.data!.meta.last_page, p + 1),
                )
              }
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send reminder to selected requests</DialogTitle>
            <DialogDescription>
              Pick Email, SMS, or both. This sends a reminder again for each selected request.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={reminderChannels.includes("email")}
                onCheckedChange={(v) => {
                  const enabled = Boolean(v);
                  setReminderChannels((prev) => {
                    const next: Array<"email" | "sms"> = enabled
                      ? Array.from(new Set([...prev, "email"]))
                      : prev.filter((x) => x !== "email");
                    return next.length > 0 ? next : ["email"];
                  });
                }}
              />
              Email
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={reminderChannels.includes("sms")}
                onCheckedChange={(v) => {
                  const enabled = Boolean(v);
                  setReminderChannels((prev) => {
                    const next: Array<"email" | "sms"> = enabled
                      ? Array.from(new Set([...prev, "sms"]))
                      : prev.filter((x) => x !== "sms");
                    return next.length > 0 ? next : ["email"];
                  });
                }}
              />
              SMS
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setReminderOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={bulkReminderPending || reminderChannels.length === 0}
              onClick={() => {
                void sendReminderSelected();
              }}
            >
              Send reminder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
