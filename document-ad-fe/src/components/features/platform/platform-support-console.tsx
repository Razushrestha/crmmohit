"use client";

import * as React from "react";
import Link from "next/link";
import { LayoutGrid, List, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";

import { PlatformKpiCard } from "@/components/features/platform/platform-kpi-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  PlatformSupportTicketAttachmentPicker,
  PlatformSupportTicketAttachmentViewer,
} from "@/components/features/platform/support-ticket-attachment-widgets";
import type {
  PlatformSupportOverview,
  PlatformSupportTicket,
  PlatformSupportTicketAttachment,
  PlatformSupportTicketMessage,
  PlatformSupportTicketStatus,
} from "@/lib/api/schemas/platform";
import { toUserMessage } from "@/lib/api/form-errors";

type ViewMode = "list" | "kanban";
type StatusFilter = PlatformSupportTicketStatus | "all";

const STATUS_COLUMNS: Array<{ key: PlatformSupportTicketStatus; label: string }> = [
  { key: "not_started", label: "Not started" },
  { key: "deferred", label: "Deferred" },
  { key: "in_progress", label: "In progress" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

function statusLabel(status: PlatformSupportTicketStatus): string {
  return STATUS_COLUMNS.find((s) => s.key === status)?.label ?? status;
}

function statusVariant(
  status: PlatformSupportTicketStatus,
): "secondary" | "info" | "success" | "destructive" {
  if (status === "in_progress") return "info";
  if (status === "completed") return "success";
  if (status === "cancelled") return "destructive";
  return "secondary";
}

export function PlatformSupportConsole({
  data,
  initialTickets,
}: {
  data: PlatformSupportOverview;
  initialTickets: PlatformSupportTicket[];
}) {
  const [view, setView] = React.useState<ViewMode>("list");
  const [tickets, setTickets] = React.useState<PlatformSupportTicket[]>(initialTickets);
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [loadingTickets, setLoadingTickets] = React.useState(false);
  const [loadingTicketId, setLoadingTicketId] = React.useState<string | null>(null);
  const [selectedTicketId, setSelectedTicketId] = React.useState<string | null>(
    initialTickets[0]?.id ?? null,
  );
  const [conversationOpen, setConversationOpen] = React.useState(false);
  const [messages, setMessages] = React.useState<PlatformSupportTicketMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = React.useState(false);
  const [sendingMessage, setSendingMessage] = React.useState(false);
  const [messageDrafts, setMessageDrafts] = React.useState<Record<string, string>>({});
  const [pendingReplyAttachments, setPendingReplyAttachments] = React.useState<
    Record<string, PlatformSupportTicketAttachment[]>
  >({});
  const [showInbox, setShowInbox] = React.useState(false);

  const loadTickets = React.useCallback(async () => {
    setLoadingTickets(true);
    try {
      const q =
        statusFilter === "all"
          ? "/api/platform/support/tickets?per_page=300"
          : `/api/platform/support/tickets?per_page=300&status=${encodeURIComponent(statusFilter)}`;
      const response = await fetch(q, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        data?: { items?: PlatformSupportTicket[] };
        error?: { message?: string } | null;
      };
      if (!response.ok || !payload.data?.items) {
        throw new Error(payload.error?.message ?? "Could not load support tickets.");
      }
      const incomingItems = payload.data.items;
      setTickets(incomingItems);
      setSelectedTicketId((prev) =>
        prev && incomingItems.some((item) => item.id === prev)
          ? prev
          : incomingItems[0]?.id ?? null,
      );
    } catch (error) {
      toast.error(toUserMessage(error));
    } finally {
      setLoadingTickets(false);
    }
  }, [statusFilter]);

  const updateStatus = async (
    ticket: PlatformSupportTicket,
    status: PlatformSupportTicketStatus,
  ) => {
    if (status === ticket.status) return;
    setLoadingTicketId(ticket.id);
    try {
      const response = await fetch(`/api/platform/support/tickets/${ticket.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = (await response.json()) as {
        data?: PlatformSupportTicket;
        error?: { message?: string } | null;
      };
      if (!response.ok || !payload.data) {
        throw new Error(payload.error?.message ?? "Could not update ticket.");
      }
      setTickets((prev) =>
        prev.map((t) => (t.id === payload.data?.id ? payload.data : t)),
      );
      void loadTickets();
      toast.success("Ticket status updated.");
    } catch (error) {
      toast.error(toUserMessage(error));
    } finally {
      setLoadingTicketId(null);
    }
  };

  const loadMessages = React.useCallback(async (ticketId: string | null) => {
    if (!ticketId) {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    try {
      const response = await fetch(`/api/platform/support/tickets/${ticketId}/messages`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        data?: { items?: PlatformSupportTicketMessage[] };
        error?: { message?: string } | null;
      };
      if (!response.ok || !payload.data?.items) {
        throw new Error(payload.error?.message ?? "Could not load conversation.");
      }
      setMessages(payload.data.items);
      void loadTickets();
    } catch (error) {
      toast.error(toUserMessage(error));
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  React.useEffect(() => {
    const boot = window.setTimeout(() => {
      void loadTickets();
    }, 0);
    const timer = window.setInterval(() => {
      void loadTickets();
    }, 20_000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(timer);
    };
  }, [loadTickets]);

  React.useEffect(() => {
    const boot = window.setTimeout(() => {
      void loadMessages(selectedTicketId);
    }, 0);
    if (!selectedTicketId) {
      return () => window.clearTimeout(boot);
    }
    const timer = window.setInterval(() => {
      void loadMessages(selectedTicketId);
    }, 10_000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(timer);
    };
  }, [selectedTicketId, loadMessages]);

  const sendMessage = async () => {
    const draft = selectedTicketId !== null ? (messageDrafts[selectedTicketId] ?? "").trim() : "";
    const attachments =
      selectedTicketId !== null ? (pendingReplyAttachments[selectedTicketId] ?? []) : [];
    if (!selectedTicketId || (draft.length < 1 && attachments.length < 1)) return;
    setSendingMessage(true);
    try {
      const response = await fetch(`/api/platform/support/tickets/${selectedTicketId}/messages`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: draft,
          ...(attachments.length > 0 ? { attachments } : {}),
        }),
      });
      const payload = (await response.json()) as { error?: { message?: string } | null };
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? "Could not send message.");
      }
      setMessageDrafts((prev) => ({
        ...prev,
        [selectedTicketId]: "",
      }));
      setPendingReplyAttachments((prev) => ({
        ...prev,
        [selectedTicketId]: [],
      }));
      await loadMessages(selectedTicketId);
      toast.success("Message sent.");
    } catch (error) {
      toast.error(toUserMessage(error));
    } finally {
      setSendingMessage(false);
    }
  };

  const openTicketCount = tickets.filter(
    (ticket) => ticket.status !== "completed" && ticket.status !== "cancelled",
  ).length;
  const escalatedCount = tickets.filter((ticket) => ticket.is_escalated).length;
  const statusCounts = STATUS_COLUMNS.reduce<Record<PlatformSupportTicketStatus, number>>(
    (acc, column) => {
      acc[column.key] = tickets.filter((ticket) => ticket.status === column.key).length;
      return acc;
    },
    {
      not_started: 0,
      deferred: 0,
      in_progress: 0,
      completed: 0,
      cancelled: 0,
    },
  );
  const selectedTicket = tickets.find((ticket) => ticket.id === selectedTicketId) ?? null;
  const activeDraft =
    selectedTicketId !== null ? (messageDrafts[selectedTicketId] ?? "") : "";
  const activeReplyAttachments =
    selectedTicketId !== null ? (pendingReplyAttachments[selectedTicketId] ?? []) : [];
  const unreadTickets = tickets.filter((ticket) => ticket.has_unread_messages);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <PlatformKpiCard
          title="Open tickets"
          value={String(openTicketCount)}
          trend={{ value: `${escalatedCount} escalated`, tone: escalatedCount > 0 ? "negative" : "neutral" }}
        />
        <PlatformKpiCard
          title="Overdue requests"
          value={String(data.overdue_requests)}
          trend={{ value: "Needs follow-up", tone: data.overdue_requests > 0 ? "negative" : "neutral" }}
        />
        <PlatformKpiCard
          title="At-risk tenants"
          value={String(data.at_risk_tenants)}
          trend={{ value: "Subscription/health risk", tone: data.at_risk_tenants > 0 ? "negative" : "neutral" }}
        />
        <PlatformKpiCard
          title="SLA breaches"
          value={String(data.support_sla_breaches)}
          trend={{ value: "Current breach count", tone: data.support_sla_breaches > 0 ? "negative" : "neutral" }}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Support tickets</CardTitle>
            <p className="text-muted-foreground mt-1 text-sm">
              Manage issues reported from tenant admin portals.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative mr-2">
              <Button
                type="button"
                variant={showInbox ? "default" : "outline"}
                size="sm"
                onClick={() => setShowInbox((prev) => !prev)}
              >
                <MessageCircle className="mr-1 size-4" aria-hidden />
                Messages
                <Badge variant={unreadTickets.length > 0 ? "destructive" : "secondary"} className="ml-1">
                  {unreadTickets.length}
                </Badge>
              </Button>
              {showInbox ? (
                <div className="bg-popover absolute right-0 z-20 mt-2 w-96 rounded-md border p-2 shadow-md">
                  <p className="mb-2 text-xs font-medium">Unread from tenant admins</p>
                  {unreadTickets.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No unread messages.</p>
                  ) : (
                    <div className="space-y-1">
                      {unreadTickets.map((ticket) => (
                        <button
                          key={ticket.id}
                          type="button"
                          className="hover:bg-accent block w-full rounded-sm px-2 py-1 text-left"
                          onClick={() => {
                            setSelectedTicketId(ticket.id);
                            setShowInbox(false);
                          }}
                        >
                          <p className="text-sm font-medium">{ticket.subject}</p>
                          <p className="text-muted-foreground text-xs">
                            {ticket.organization?.name ?? "Unknown tenant"} ·{" "}
                            {ticket.reported_by?.name ?? "Unknown"}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
            <div className="mr-2 hidden items-center gap-1 lg:flex">
              <Button
                variant={statusFilter === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter("all")}
              >
                All
                <Badge variant="secondary" className="ml-1">
                  {tickets.length}
                </Badge>
              </Button>
              {STATUS_COLUMNS.map((column) => (
                <Button
                  key={column.key}
                  variant={statusFilter === column.key ? "default" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter(column.key)}
                >
                  {column.label}
                  <Badge variant="secondary" className="ml-1">
                    {statusCounts[column.key]}
                  </Badge>
                </Button>
              ))}
            </div>
            <Button
              variant={view === "list" ? "default" : "outline"}
              size="sm"
              onClick={() => setView("list")}
            >
              <List className="mr-1 size-4" aria-hidden />
              List
            </Button>
            <Button
              variant={view === "kanban" ? "default" : "outline"}
              size="sm"
              onClick={() => setView("kanban")}
            >
              <LayoutGrid className="mr-1 size-4" aria-hidden />
              Kanban
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loadingTickets ? (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" />
              Loading support tickets...
            </p>
          ) : tickets.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No support tickets yet.
            </p>
          ) : view === "list" ? (
            <div className="space-y-2">
              {tickets.map((ticket) => (
                <TicketRow
                  key={ticket.id}
                  ticket={ticket}
                  selected={ticket.id === selectedTicketId}
                  loading={loadingTicketId === ticket.id}
                  onSelect={(id) => {
                    setSelectedTicketId(id);
                    setConversationOpen(true);
                  }}
                  onStatusChange={updateStatus}
                />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 xl:grid-cols-5">
              {STATUS_COLUMNS.map((column) => (
                <div key={column.key} className="rounded-md border p-2">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-medium">{column.label}</p>
                    <Badge variant="secondary">
                      {tickets.filter((ticket) => ticket.status === column.key).length}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {tickets
                      .filter((ticket) => ticket.status === column.key)
                      .map((ticket) => (
                        <TicketCard
                          key={ticket.id}
                          ticket={ticket}
                          selected={ticket.id === selectedTicketId}
                          loading={loadingTicketId === ticket.id}
                          onSelect={(id) => {
                            setSelectedTicketId(id);
                            setConversationOpen(true);
                          }}
                          onStatusChange={updateStatus}
                        />
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={conversationOpen && Boolean(selectedTicket)} onOpenChange={setConversationOpen}>
        <DialogContent className="flex max-h-[min(95vh,1020px)] w-full max-w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden p-6 sm:max-w-7xl xl:max-w-[min(1400px,calc(100vw-2rem))]">
          <DialogHeader className="shrink-0 space-y-1 pb-4">
            <DialogTitle>Conversation · {selectedTicket?.subject ?? "Support ticket"}</DialogTitle>
            <p className="text-muted-foreground text-xs">
              Business: {selectedTicket?.organization?.name ?? "Unknown tenant"} · Contact:{" "}
              {selectedTicket?.reported_by?.name ?? "Unknown"} ({selectedTicket?.reported_by?.email ?? "No email"})
            </p>
          </DialogHeader>
          {selectedTicket ? (
            <div className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden">
              <div className="border-border flex max-h-[min(74vh,780px)] min-h-[380px] flex-1 flex-col gap-3 overflow-y-auto border-t pt-4 pr-1">
                {(selectedTicket.attachments?.length ?? 0) > 0 ? (
                  <div className="bg-muted/30 shrink-0 rounded-lg border p-3">
                    <p className="text-muted-foreground mb-2 text-xs font-medium">
                      Files from tenant submission
                    </p>
                    <PlatformSupportTicketAttachmentViewer
                      ticketId={selectedTicket.id}
                      attachments={selectedTicket.attachments ?? []}
                    />
                  </div>
                ) : null}
                {loadingMessages ? (
                  <p className="text-muted-foreground flex shrink-0 items-center gap-2 text-sm">
                    <Loader2 className="size-4 animate-spin" />
                    Loading conversation...
                  </p>
                ) : messages.length === 0 ? (
                  <p className="text-muted-foreground shrink-0 text-sm">
                    No messages yet. Send an update to the tenant admin.
                  </p>
                ) : (
                  <div className="space-y-2 pb-2">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.author?.is_platform ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3 py-2 ${
                            message.author?.is_platform
                              ? "bg-brand-gradient text-white"
                              : "bg-slate-100 text-slate-900"
                          }`}
                        >
                          <div className="mb-1 flex items-center gap-2">
                            <p className="text-xs font-semibold">{message.author?.name ?? "Unknown"}</p>
                            <Badge
                              variant={message.author?.is_platform ? "info" : "secondary"}
                              className="h-5 px-2 text-[10px]"
                            >
                              {message.author?.is_platform ? "Super admin" : "Admin"}
                            </Badge>
                          </div>
                          {message.body.trim().length > 0 ? (
                            <p className="text-sm whitespace-pre-wrap">{message.body}</p>
                          ) : null}
                          {(message.attachments?.length ?? 0) > 0 ? (
                            <div className={message.body.trim().length > 0 ? "mt-2" : ""}>
                              <PlatformSupportTicketAttachmentViewer
                                ticketId={selectedTicket.id}
                                attachments={message.attachments ?? []}
                              />
                            </div>
                          ) : null}
                          <p
                            className={`mt-1 text-[11px] ${
                              message.author?.is_platform ? "text-white/80" : "text-slate-500"
                            }`}
                          >
                            {message.created_at ? new Date(message.created_at).toLocaleString() : ""}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="border-border shrink-0 space-y-2 border-t pt-4">
                <div className="flex items-center gap-2">
                  <input
                    className="border-input h-9 w-full rounded-md border px-3 text-sm"
                    placeholder={`Reply in "${selectedTicket.subject}" thread...`}
                    value={activeDraft}
                    onChange={(event) => {
                      if (!selectedTicketId) return;
                      const next = event.target.value;
                      setMessageDrafts((prev) => ({
                        ...prev,
                        [selectedTicketId]: next,
                      }));
                    }}
                  />
                  <Button
                    disabled={
                      sendingMessage ||
                      !selectedTicketId ||
                      (activeDraft.trim().length < 1 && activeReplyAttachments.length < 1)
                    }
                    onClick={() => void sendMessage()}
                  >
                    {sendingMessage ? <Loader2 className="size-4 animate-spin" /> : null}
                    Send
                  </Button>
                </div>
                {selectedTicketId ? (
                  <PlatformSupportTicketAttachmentPicker
                    ticketId={selectedTicketId}
                    pending={activeReplyAttachments}
                    onPendingChange={(next) =>
                      setPendingReplyAttachments((prev) => ({
                        ...prev,
                        [selectedTicketId]: next,
                      }))
                    }
                    disabled={sendingMessage}
                  />
                ) : null}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TicketRow({
  ticket,
  selected,
  loading,
  onSelect,
  onStatusChange,
}: {
  ticket: PlatformSupportTicket;
  selected: boolean;
  loading: boolean;
  onSelect: (id: string) => void;
  onStatusChange: (
    ticket: PlatformSupportTicket,
    status: PlatformSupportTicketStatus,
  ) => Promise<void>;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(ticket.id)}
      onMouseDown={() => onSelect(ticket.id)}
      className={`block w-full rounded-md border p-3 text-left ${
        selected ? "border-violet-400 bg-violet-50/40" : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-medium">{ticket.subject}</p>
          <p className="text-muted-foreground text-xs">{ticket.description}</p>
          <p className="text-muted-foreground text-xs">
            {ticket.organization?.name ?? "Unknown tenant"}
            {ticket.request ? (
              <>
                {" · "}
                <Link href={`/organizations/${ticket.organization?.id}`} className="underline">
                  {ticket.request.reference}
                </Link>
              </>
            ) : null}
          </p>
          <p className="text-muted-foreground text-xs">
            Raised by {ticket.reported_by?.name ?? "Unknown"} ({ticket.reported_by?.email ?? "No email"})
          </p>
        </div>
        <div className="flex items-center gap-2">
          {ticket.is_escalated ? <Badge variant="destructive">Escalated</Badge> : null}
          <Badge variant="outline">{ticket.priority}</Badge>
          {(ticket.attachments?.length ?? 0) > 0 ? (
            <Badge variant="secondary">{ticket.attachments?.length} file(s)</Badge>
          ) : null}
          <Badge variant={statusVariant(ticket.status)}>{statusLabel(ticket.status)}</Badge>
          <StatusSelect
            value={ticket.status}
            disabled={loading}
            onChange={(next) => void onStatusChange(ticket, next)}
          />
          {loading ? <Loader2 className="size-4 animate-spin text-slate-500" /> : null}
        </div>
      </div>
    </button>
  );
}

function TicketCard({
  ticket,
  selected,
  loading,
  onSelect,
  onStatusChange,
}: {
  ticket: PlatformSupportTicket;
  selected: boolean;
  loading: boolean;
  onSelect: (id: string) => void;
  onStatusChange: (
    ticket: PlatformSupportTicket,
    status: PlatformSupportTicketStatus,
  ) => Promise<void>;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(ticket.id)}
      onMouseDown={() => onSelect(ticket.id)}
      className={`block w-full rounded-md border p-2 text-left ${
        selected ? "border-violet-400 bg-violet-50/40" : ""
      }`}
    >
      <p className="text-sm font-medium">{ticket.subject}</p>
      <p className="text-muted-foreground mt-1 text-xs">{ticket.organization?.name ?? "Unknown tenant"}</p>
      <p className="text-muted-foreground mt-1 text-xs">
        {ticket.reported_by?.name ?? "Unknown"} · {ticket.reported_by?.email ?? "No email"}
      </p>
      <Badge className="mt-2" variant="outline">
        {ticket.priority}
      </Badge>
      {ticket.is_escalated ? (
        <Badge className="mt-2" variant="destructive">
          Escalated
        </Badge>
      ) : null}
      <div className="mt-2 flex items-center gap-2">
        <StatusSelect
          value={ticket.status}
          disabled={loading}
          onChange={(next) => void onStatusChange(ticket, next)}
        />
        {loading ? <Loader2 className="size-4 animate-spin text-slate-500" /> : null}
      </div>
    </button>
  );
}

function StatusSelect({
  value,
  disabled,
  onChange,
}: {
  value: PlatformSupportTicketStatus;
  disabled: boolean;
  onChange: (status: PlatformSupportTicketStatus) => void;
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      className="border-input h-8 rounded-md border bg-white px-2 text-xs"
      onChange={(event) => onChange(event.target.value as PlatformSupportTicketStatus)}
    >
      {STATUS_COLUMNS.map((status) => (
        <option key={status.key} value={status.key}>
          {status.label}
        </option>
      ))}
    </select>
  );
}
