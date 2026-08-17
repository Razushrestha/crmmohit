"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarClock, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  usePatchDocumentRequest,
  useRequest,
  useSendRequestReminder,
  useUpdateRequestReminders,
} from "@/hooks/use-requests";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/api/schemas/auth";
import type { DocumentRequest } from "@/lib/api/schemas/requests";
import { datetimeLocalToIso, isoToDatetimeLocalValue } from "@/lib/datetime-local";
import { AppPermission, userHasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

import { RequestStateBadge } from "./request-state-badge";
import { RequestTimeline } from "./request-timeline";
import { RequestDocumentsSection } from "./request-documents-section";
import { RequestCommentsSection } from "./request-comments-section";
import { RequestTransitionMenu } from "./request-transition-menu";

type Props = { uuid: string; user: AuthUser };

export function RequestDetailPage({ uuid, user }: Props) {
  const searchParams = useSearchParams();
  const { data: request, isLoading, isError, error } = useRequest(uuid);
  const sendReminder = useSendRequestReminder(uuid);
  const updateReminders = useUpdateRequestReminders(uuid);
  const canManage = userHasPermission(user, AppPermission.RequestsUpdate);
  const canViewFiles = userHasPermission(user, AppPermission.DocumentsView);
  const canSendReminder =
    canManage &&
    request != null &&
    Boolean(request.primary_applicant.email || request.primary_applicant.phone);
  const [reminderOpen, setReminderOpen] = React.useState(false);
  const [portalOpening, setPortalOpening] = React.useState(false);
  const [channels, setChannels] = React.useState<Array<"email" | "sms">>(
    (request?.effective_reminder_channels ?? ["email"]) as Array<"email" | "sms">,
  );

  React.useEffect(() => {
    if (!request) return;
    setChannels(
      (request.reminder_channels_override ?? request.effective_reminder_channels ?? ["email"]) as Array<
        "email" | "sms"
      >,
    );
  }, [request]);

  const openPortal = React.useCallback(async (requestId: string) => {
    setPortalOpening(true);
    try {
      const response = await fetch(`/api/requests/${requestId}/portal-link`, {
        method: "GET",
      });
      const json = await response.json();
      const url = json?.data?.url as string | undefined;
      if (!response.ok || !url) {
        throw new Error("Could not generate portal link.");
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open client portal.");
    } finally {
      setPortalOpening(false);
    }
  }, []);

  React.useEffect(() => {
    const docFocus = searchParams.get("document");
    if (!docFocus || !request) return;

    let cancelled = false;
    const run = () => {
      const el = document.getElementById(`request-document-${docFocus}`);
      if (!el || cancelled) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-primary/50", "ring-offset-2", "rounded-md");
      window.setTimeout(() => {
        if (!cancelled) {
          el.classList.remove("ring-2", "ring-primary/50", "ring-offset-2", "rounded-md");
        }
      }, 4500);
    };

    const frame = window.requestAnimationFrame(run);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [searchParams, request]);

  if (isLoading) {
    return (
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Loader2 aria-hidden className="size-4 animate-spin" />
        Loading request…
      </div>
    );
  }

  if (isError || !request) {
    const message =
      error instanceof ApiError ? error.message : "Request not found.";
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load request</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/requests">
            <ArrowLeft aria-hidden />
            Back to requests
          </Link>
        </Button>
        <RequestClientSummaryCard
          request={request}
          canManage={canManage}
          canSendReminder={canSendReminder}
          reminderPending={sendReminder.isPending}
          onSendReminder={() => setReminderOpen(true)}
          onOpenPortal={() => void openPortal(request.id)}
          portalOpening={portalOpening}
        />
        <RequestDueDateEditor request={request} requestUuid={uuid} user={user} canManage={canManage} />
        {canManage ? (
          <div className="flex justify-end">
            <RequestTransitionMenu request={request} />
          </div>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <RequestDocumentsSection
            request={request}
            canReview={canManage}
            canRequestAdditional={canManage}
            canViewFiles={canViewFiles}
          />
          <RequestCommentsSection request={request} canComment />
        </div>
        <div className="space-y-6">
          <RequestTimeline request={request} />
          {userHasPermission(user, AppPermission.AuditView) ? (
            <Button variant="outline" size="sm" className="w-full" asChild>
              <Link href={`/audit?request_uuid=${encodeURIComponent(uuid)}`}>Full audit trail</Link>
            </Button>
          ) : null}
          {canManage ? (
            <RequestReminderSettings
              request={request}
              saving={updateReminders.isPending}
              onSave={(input) =>
                updateReminders.mutate(input, {
                  onSuccess: () => toast.success("Reminder settings updated."),
                  onError: (e) => toast.error(e.message),
                })
              }
            />
          ) : null}
        </div>
      </div>
      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send reminder</DialogTitle>
            <DialogDescription>
              Choose email, SMS, or both. Every click sends a new reminder and is logged in activity.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={channels.includes("email")}
                  onCheckedChange={(v) => {
                    const enabled = Boolean(v);
                    setChannels((prev) => {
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
                  checked={channels.includes("sms")}
                  onCheckedChange={(v) => {
                    const enabled = Boolean(v);
                    setChannels((prev) => {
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
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setReminderOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={sendReminder.isPending || channels.length === 0}
              onClick={() =>
                sendReminder.mutate(
                  { channels },
                  {
                    onSuccess: () => {
                      toast.success("Reminder sent.");
                      setReminderOpen(false);
                    },
                    onError: (e) => toast.error(e.message),
                  },
                )
              }
            >
              {sendReminder.isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
              ) : null}
              Send reminder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function formatDueAtLabel(iso: string | null | undefined): string {
  if (!iso) return "No deadline";
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function RequestDueDateEditor({
  request,
  requestUuid,
  user,
  canManage,
}: {
  request: DocumentRequest;
  requestUuid: string;
  user: AuthUser;
  canManage: boolean;
}) {
  const patchDue = usePatchDocumentRequest(requestUuid);
  const canEditDeadline =
    canManage && (user.roles.includes("admin") || request.state.value === "draft");

  const [open, setOpen] = React.useState(false);
  const [draftLocal, setDraftLocal] = React.useState(isoToDatetimeLocalValue(request.due_at ?? undefined));

  React.useEffect(() => {
    setDraftLocal(isoToDatetimeLocalValue(request.due_at ?? undefined));
  }, [request.due_at]);

  const save = () => {
    const iso = datetimeLocalToIso(draftLocal);
    patchDue.mutate(
      { due_at: iso ?? null },
      {
        onSuccess: () => {
          toast.success("Deadline updated.");
          setOpen(false);
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  const clearDeadline = () => {
    patchDue.mutate(
      { due_at: null },
      {
        onSuccess: () => {
          toast.success("Deadline cleared.");
          setOpen(false);
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  return (
    <div className="space-y-1 rounded-lg border bg-card px-4 py-3 text-sm shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <CalendarClock className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <span className="text-muted-foreground shrink-0">Deadline</span>
          <span className="font-medium wrap-break-word">{formatDueAtLabel(request.due_at)}</span>
          {request.is_overdue ? (
            <span className="bg-destructive/15 text-destructive shrink-0 rounded-full px-2 py-0.5 text-xs font-medium">
              Overdue
            </span>
          ) : null}
        </div>
        {canEditDeadline ? (
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
            Edit deadline
          </Button>
        ) : null}
      </div>
      {canManage && !canEditDeadline ? (
        <p className="text-muted-foreground text-xs">
          Only organisation admins can change the deadline after this request leaves draft.
        </p>
      ) : null}

      {canEditDeadline ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit deadline</DialogTitle>
              <DialogDescription>
                Shown on the client portal and used for reminders and &quot;at risk&quot; metrics. Clear to remove the
                deadline.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-2">
              <label className="text-sm font-medium" htmlFor="due-at-edit">
                Due date &amp; time
              </label>
              <Input
                id="due-at-edit"
                type="datetime-local"
                className="max-w-full sm:max-w-xs"
                value={draftLocal}
                onChange={(e) => setDraftLocal(e.target.value)}
              />
            </div>
            <DialogFooter className="gap-2 sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={patchDue.isPending || !request.due_at}
                onClick={() => clearDeadline()}
              >
                Clear deadline
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" disabled={patchDue.isPending} onClick={() => save()}>
                  {patchDue.isPending ? (
                    <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
                  ) : null}
                  Save
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

function RequestClientSummaryCard({
  request,
  canManage,
  canSendReminder,
  reminderPending,
  onSendReminder,
  onOpenPortal,
  portalOpening,
}: {
  request: DocumentRequest;
  canManage: boolean;
  canSendReminder: boolean;
  reminderPending: boolean;
  onSendReminder: () => void;
  onOpenPortal: () => void;
  portalOpening: boolean;
}) {
  const pct = request.progress
    ? request.progress.required_total > 0
      ? request.progress.required_percent
      : request.progress.percent
    : 0;
  const initials = request.primary_applicant.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="rounded-xl border border-violet-300/60 bg-brand-gradient p-4 text-white shadow-sm">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex size-12 items-center justify-center rounded-full bg-cyan-500/90 text-sm font-bold text-white">
          {initials || "CL"}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-semibold">{request.primary_applicant.name}</h1>
            <span
              className={cn(
                "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                request.state.value === "completed"
                  ? "bg-emerald-400/25 text-emerald-100"
                  : "bg-white/20 text-white",
              )}
            >
              {request.state.label}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-white/85">
            <span>{request.primary_applicant.email ?? "-"}</span>
            <span>{request.primary_applicant.phone ?? "-"}</span>
            <span>{request.template_name ?? "Manual template"}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative grid size-14 place-items-center rounded-full bg-white/15">
            <div
              className="absolute inset-0 rounded-full"
              style={{
                background: `conic-gradient(#f59e0b ${pct * 3.6}deg, rgba(255,255,255,0.22) 0deg)`,
              }}
            />
            <div className="relative z-10 grid size-10 place-items-center rounded-full bg-white text-xs font-semibold text-violet-700">
              {pct}%
            </div>
          </div>
          <div className="grid gap-2">
            <Button
              size="sm"
              variant="secondary"
              className="border border-violet-200 bg-white text-slate-800 hover:bg-violet-50"
              disabled={portalOpening}
              onClick={onOpenPortal}
            >
              {portalOpening ? (
                <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
              ) : null}
              Open Client Portal
            </Button>
            {canManage && canSendReminder ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="border border-violet-200 bg-white text-slate-800 hover:bg-violet-50"
                disabled={reminderPending}
                onClick={onSendReminder}
              >
                {reminderPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
                ) : null}
                Send Reminder
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function RequestReminderSettings({
  request,
  saving,
  onSave,
}: {
  request: DocumentRequest;
  saving: boolean;
  onSave: (input: {
    reminder_schedule_override?: number[] | null;
    reminder_channels_override?: Array<"email" | "sms"> | null;
    escalation_after_days_override?: number | null;
    escalation_recipient_override?: "request_owner" | "admin" | null;
  }) => void;
}) {
  const [days, setDays] = React.useState<number[]>(
    request.reminder_schedule_override ?? request.effective_reminder_schedule ?? [3, 7, 10],
  );
  const [channels, setChannels] = React.useState<Array<"email" | "sms">>(
    (request.reminder_channels_override ?? request.effective_reminder_channels ?? ["email"]) as Array<
      "email" | "sms"
    >,
  );
  const [escalationDays, setEscalationDays] = React.useState<number | "">(
    request.escalation_after_days_override ?? "",
  );
  const [escalationRecipient, setEscalationRecipient] = React.useState<"request_owner" | "admin">(
    (request.escalation_recipient_override ?? "request_owner") as "request_owner" | "admin",
  );

  const toggleChannel = (channel: "email" | "sms", enabled: boolean) => {
    const next = enabled
      ? Array.from(new Set([...channels, channel]))
      : channels.filter((c) => c !== channel);
    setChannels(next.length > 0 ? next : ["email"]);
  };

  const setDayAt = (index: number, value: string) => {
    const parsed = Number.parseInt(value, 10);
    setDays((prev) => prev.map((day, i) => (i === index ? (Number.isFinite(parsed) ? parsed : 0) : day)));
  };
  const addDay = () => setDays((prev) => [...prev, 0]);
  const removeDay = (index: number) => setDays((prev) => prev.filter((_, i) => i !== index));

  return (
    <div className="rounded-md border p-4">
      <h3 className="text-sm font-semibold">Client reminder overrides</h3>
      <p className="text-muted-foreground mt-1 text-xs">
        This updates only this client request. Template defaults stay unchanged.
      </p>

      <div className="mt-4 space-y-3">
        <div>
          <p className="mb-1 text-xs font-medium">Channels</p>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={channels.includes("email")}
                onCheckedChange={(v) => toggleChannel("email", Boolean(v))}
              />
              Email
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={channels.includes("sms")}
                onCheckedChange={(v) => toggleChannel("sms", Boolean(v))}
              />
              SMS
            </label>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-medium">Reminder days after sent</p>
            <Button size="sm" variant="outline" type="button" onClick={addDay}>
              Add day
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {days.map((day, index) => (
              <div key={`${index}-${day}`} className="flex items-center gap-1">
                <Input
                  type="number"
                  min={1}
                  max={90}
                  value={day > 0 ? String(day) : ""}
                  onChange={(e) => setDayAt(index, e.target.value)}
                  placeholder="Day"
                  className="h-9 w-20"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeDay(index)}
                  disabled={days.length <= 1}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-medium">Escalate after days</p>
            <Input
              type="number"
              min={1}
              max={180}
              value={escalationDays}
              onChange={(e) => {
                const next = Number.parseInt(e.target.value, 10);
                setEscalationDays(Number.isFinite(next) ? next : "");
              }}
              placeholder="e.g. 14"
              className="h-9"
            />
          </div>
          <div>
            <p className="mb-1 text-xs font-medium">Escalation to</p>
            <Select
              value={escalationRecipient}
              onValueChange={(value) =>
                setEscalationRecipient(value as "request_owner" | "admin")
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="request_owner">User who requested document</SelectItem>
                <SelectItem value="admin">Admin email</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          size="sm"
          disabled={saving}
          onClick={() => {
            const parsedDays = days.filter((n) => Number.isFinite(n) && n > 0 && n <= 90);

            onSave({
              reminder_schedule_override: parsedDays.length > 0 ? parsedDays : null,
              reminder_channels_override: channels.length > 0 ? channels : ["email"],
              escalation_after_days_override:
                typeof escalationDays === "number" && escalationDays >= 1
                  ? escalationDays
                  : null,
              escalation_recipient_override: escalationRecipient,
            });
          }}
        >
          {saving ? "Saving..." : "Save overrides"}
        </Button>
      </div>
    </div>
  );
}
