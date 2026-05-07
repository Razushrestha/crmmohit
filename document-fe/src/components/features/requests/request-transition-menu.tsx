"use client";

import * as React from "react";
import { ChevronDown, Loader2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useTransitionRequest, useUpdateRequestReminders } from "@/hooks/use-requests";
import { ApiError } from "@/lib/api/errors";
import type { DocumentRequest, RequestStateValue } from "@/lib/api/schemas/requests";
import { ALLOWED_TRANSITIONS, REQUEST_STATE_BY_VALUE } from "@/lib/requests/state";

type Props = { request: DocumentRequest };

/**
 * Dropdown that surfaces only the legal next states for a request.
 *
 * Transitions that close/end the request (`rejected`, `expired`, `archived`)
 * prompt for a reason via a dialog so we capture intent in the audit log.
 */
export function RequestTransitionMenu({ request }: Props) {
  const transition = useTransitionRequest(request.id);
  const updateReminders = useUpdateRequestReminders(request.id);
  const allowed = ALLOWED_TRANSITIONS[request.state.value] ?? [];

  const [pending, setPending] = React.useState<RequestStateValue | null>(null);
  const [reason, setReason] = React.useState("");
  const [sendDialogOpen, setSendDialogOpen] = React.useState(false);
  const [confirmSend, setConfirmSend] = React.useState(false);
  const [channels, setChannels] = React.useState<Array<"email" | "sms">>(
    (request.reminder_channels_override ?? request.effective_reminder_channels ?? ["email"]) as Array<
      "email" | "sms"
    >,
  );
  const [days, setDays] = React.useState<number[]>(
    request.reminder_schedule_override ?? request.effective_reminder_schedule ?? [3, 7, 10],
  );
  const [escalationDays, setEscalationDays] = React.useState<number | "">(
    request.escalation_after_days_override ?? "",
  );
  const [escalationRecipient, setEscalationRecipient] = React.useState<"request_owner" | "admin">(
    (request.escalation_recipient_override ?? "request_owner") as "request_owner" | "admin",
  );

  if (allowed.length === 0) return null;

  const requiresReason = (target: RequestStateValue) =>
    target === "rejected" || target === "expired";

  const perform = async (target: RequestStateValue, reasonText?: string) => {
    try {
      await transition.mutateAsync({ target, reason: reasonText });
      toast.success(`Moved to ${REQUEST_STATE_BY_VALUE[target].label}`);
      setPending(null);
      setReason("");
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Could not change state. Try again.";
      toast.error(message);
    }
  };

  const setDayAt = (index: number, value: string) => {
    const parsed = Number.parseInt(value, 10);
    setDays((prev) => prev.map((day, i) => (i === index ? (Number.isFinite(parsed) ? parsed : 0) : day)));
  };

  const addDay = () => setDays((prev) => [...prev, 0]);
  const removeDay = (index: number) => setDays((prev) => prev.filter((_, i) => i !== index));

  const toggleChannel = (channel: "email" | "sms", enabled: boolean) => {
    const next = enabled ? Array.from(new Set([...channels, channel])) : channels.filter((c) => c !== channel);
    setChannels(next.length > 0 ? next : ["email"]);
  };

  const performSend = async () => {
    try {
      const parsedDays = days.filter((n) => Number.isFinite(n) && n >= 1 && n <= 90);
      await updateReminders.mutateAsync({
        reminder_schedule_override: parsedDays.length > 0 ? parsedDays : null,
        reminder_channels_override: channels,
        escalation_after_days_override:
          typeof escalationDays === "number" && escalationDays >= 1 ? escalationDays : null,
        escalation_recipient_override: escalationRecipient,
      });
      await transition.mutateAsync({ target: "sent", confirm_send: true });
      toast.success(`Moved to ${REQUEST_STATE_BY_VALUE.sent.label}`);
      setSendDialogOpen(false);
      setConfirmSend(false);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "Could not send request. Try again.";
      toast.error(message);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button disabled={transition.isPending}>
            {transition.isPending ? (
              <Loader2 aria-hidden className="animate-spin" />
            ) : null}
            Change state
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {allowed.map((target) => {
            const meta = REQUEST_STATE_BY_VALUE[target];
            return (
              <DropdownMenuItem
                key={target}
                onSelect={(event) => {
                  event.preventDefault();
                  if (requiresReason(target)) {
                    setPending(target);
                  } else if (target === "sent") {
                    setSendDialogOpen(true);
                  } else {
                    void perform(target);
                  }
                }}
              >
                <span>
                  <span className="font-medium">{meta.label}</span>
                  <span className="text-muted-foreground block text-xs">
                    {meta.description}
                  </span>
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pending
                ? `Move request to ${REQUEST_STATE_BY_VALUE[pending].label}`
                : ""}
            </DialogTitle>
            <DialogDescription>
              Please record a reason — this is captured in the audit log.
            </DialogDescription>
          </DialogHeader>

          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={4}
            placeholder="Why is this being closed?"
          />

          <DialogFooter>
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              disabled={reason.trim().length === 0 || transition.isPending}
              onClick={() => pending && perform(pending, reason.trim())}
            >
              {transition.isPending ? (
                <Loader2 aria-hidden className="animate-spin" />
              ) : null}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send request to client</DialogTitle>
            <DialogDescription>
              Confirm send and set reminder channels/timing for this request.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-medium">Reminder channels</p>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={channels.includes("email")} onCheckedChange={(v) => toggleChannel("email", Boolean(v))} />
                  Email
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={channels.includes("sms")} onCheckedChange={(v) => toggleChannel("sms", Boolean(v))} />
                  SMS
                </label>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-medium">Reminder days after send</p>
                <Button size="sm" type="button" variant="outline" onClick={addDay}>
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
                      onChange={(event) => setDayAt(index, event.target.value)}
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
              <div className="space-y-1">
                <p className="text-xs font-medium">Escalate after days</p>
                <Input
                  type="number"
                  min={1}
                  max={180}
                  value={escalationDays}
                  onChange={(event) => {
                    const next = Number.parseInt(event.target.value, 10);
                    setEscalationDays(Number.isFinite(next) ? next : "");
                  }}
                  placeholder="e.g. 14"
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium">Escalation to</p>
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

            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={confirmSend} onCheckedChange={(v) => setConfirmSend(Boolean(v))} />
              I confirm this request should be sent now.
            </label>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setSendDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!confirmSend || transition.isPending || updateReminders.isPending}
              onClick={() => void performSend()}
            >
              {transition.isPending || updateReminders.isPending ? (
                <Loader2 aria-hidden className="animate-spin" />
              ) : null}
              Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
