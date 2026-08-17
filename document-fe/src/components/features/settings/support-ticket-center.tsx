"use client";

import * as React from "react";
import { Loader2, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";

import {
  SupportTicketAttachmentPicker,
  SupportTicketAttachmentViewer,
} from "@/components/features/settings/support-ticket-attachment-widgets";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useCreateSupportTicketMessage,
  useCreateSupportTicket,
  useSupportTicketMessages,
  useSupportTickets,
} from "@/hooks/use-support-tickets";
import type {
  SupportTicketAttachment,
  SupportTicketPriority,
  SupportTicketStatus,
} from "@/lib/api/schemas/support";
import { createSupportTicketInputSchema } from "@/lib/api/schemas/support";
import { toUserMessage } from "@/lib/api/form-errors";

const statuses: Array<{ value: SupportTicketStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "not_started", label: "Not started" },
  { value: "deferred", label: "Deferred" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

function statusLabel(status: SupportTicketStatus): string {
  switch (status) {
    case "not_started":
      return "Not started";
    case "deferred":
      return "Deferred";
    case "in_progress":
      return "In progress";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
  }
}

function statusVariant(status: SupportTicketStatus): "secondary" | "info" | "success" | "destructive" {
  if (status === "completed") return "success";
  if (status === "cancelled") return "destructive";
  if (status === "in_progress") return "info";
  return "secondary";
}

export function SupportTicketCenter() {
  const [activeStatus, setActiveStatus] = React.useState<SupportTicketStatus | "all">(
    "all",
  );
  const [subject, setSubject] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isEscalated, setIsEscalated] = React.useState(false);
  const [priority, setPriority] = React.useState<SupportTicketPriority>("medium");
  const [pendingTicketAttachments, setPendingTicketAttachments] = React.useState<SupportTicketAttachment[]>(
    [],
  );
  const [pendingReplyAttachments, setPendingReplyAttachments] = React.useState<
    Record<string, SupportTicketAttachment[]>
  >({});
  const [selectedTicketId, setSelectedTicketId] = React.useState<string | null>(null);
  const [conversationOpen, setConversationOpen] = React.useState(false);
  const [messageDrafts, setMessageDrafts] = React.useState<Record<string, string>>({});

  const list = useSupportTickets({ status: activeStatus });
  const createTicket = useCreateSupportTicket();
  const createMessage = useCreateSupportTicketMessage();
  const messages = useSupportTicketMessages(selectedTicketId, Boolean(selectedTicketId));

  React.useEffect(() => {
    const firstId = list.data?.items?.[0]?.id ?? null;
    if (!selectedTicketId && firstId) {
      const timer = window.setTimeout(() => setSelectedTicketId(firstId), 0);
      return () => window.clearTimeout(timer);
    }
    if (selectedTicketId && !(list.data?.items ?? []).some((item) => item.id === selectedTicketId)) {
      const timer = window.setTimeout(() => setSelectedTicketId(firstId), 0);
      return () => window.clearTimeout(timer);
    }
  }, [list.data?.items, selectedTicketId]);

  React.useEffect(() => {
    if (!selectedTicketId || !messages.data) return;
    void list.refetch();
  }, [selectedTicketId, messages.data, list.refetch]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = createSupportTicketInputSchema.safeParse({
      subject: subject.trim(),
      description: description.trim(),
      attachments: pendingTicketAttachments.length > 0 ? pendingTicketAttachments : undefined,
      is_escalated: isEscalated,
      priority,
    });

    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "Please fix the form.";
      toast.error(msg);
      return;
    }

    try {
      await createTicket.mutateAsync(parsed.data);
      setSubject("");
      setDescription("");
      setPendingTicketAttachments([]);
      setIsEscalated(false);
      setPriority("medium");
      toast.success("Ticket submitted. Our platform team will review it.");
    } catch (error) {
      toast.error(toUserMessage(error));
    }
  };

  const selectedTicket =
    (list.data?.items ?? []).find((item) => item.id === selectedTicketId) ?? null;
  const activeDraft =
    selectedTicketId !== null ? (messageDrafts[selectedTicketId] ?? "") : "";
  const activeReplyAttachments =
    selectedTicketId !== null ? (pendingReplyAttachments[selectedTicketId] ?? []) : [];

  const sendMessage = async () => {
    const draft = selectedTicketId !== null ? (messageDrafts[selectedTicketId] ?? "").trim() : "";
    const attachments =
      selectedTicketId !== null ? (pendingReplyAttachments[selectedTicketId] ?? []) : [];
    if (!selectedTicketId || (draft.length < 1 && attachments.length < 1)) return;
    try {
      await createMessage.mutateAsync({
        ticketId: selectedTicketId,
        body: draft,
        attachments: attachments.length > 0 ? attachments : undefined,
      });
      setMessageDrafts((prev) => ({
        ...prev,
        [selectedTicketId]: "",
      }));
      setPendingReplyAttachments((prev) => ({
        ...prev,
        [selectedTicketId]: [],
      }));
      toast.success("Message sent.");
    } catch (error) {
      toast.error(toUserMessage(error));
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Report an issue</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={onSubmit}>
            <div className="space-y-1.5">
              <Label htmlFor="ticket-subject">Subject</Label>
              <Input
                id="ticket-subject"
                placeholder="Short summary of the issue"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ticket-description">Description</Label>
              <Textarea
                id="ticket-description"
                rows={5}
                placeholder="What happened, where it happened, and what you expected. Optional if you attach files."
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            <SupportTicketAttachmentPicker
              variant="draft"
              pending={pendingTicketAttachments}
              onPendingChange={setPendingTicketAttachments}
              disabled={createTicket.isPending}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isEscalated}
                onChange={(event) => setIsEscalated(event.target.checked)}
              />
              Mark as escalated (urgent)
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="ticket-priority">Priority</Label>
              <select
                id="ticket-priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value as SupportTicketPriority)}
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <Button type="submit" disabled={createTicket.isPending}>
              {createTicket.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              Submit ticket
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your tickets</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs
            value={activeStatus}
            onValueChange={(value) => setActiveStatus(value as SupportTicketStatus | "all")}
          >
            <TabsList className="flex flex-wrap">
              {statuses.map((status) => (
                <TabsTrigger key={status.value} value={status.value}>
                  {status.label}
                  {status.value === "all" ? (
                    <Badge variant="secondary" className="ml-1">
                      {list.data?.meta.total ?? 0}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="ml-1">
                      {list.data?.meta.status_counts?.[status.value] ?? 0}
                    </Badge>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {list.isLoading ? (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" />
              Loading tickets...
            </p>
          ) : null}
          {list.isError ? (
            <p className="text-sm text-destructive">Could not load tickets right now.</p>
          ) : null}

          {!list.isLoading && !list.isError && (list.data?.items.length ?? 0) === 0 ? (
            <p className="text-muted-foreground text-sm">
              No tickets in this status yet.
            </p>
          ) : null}

          <div className="space-y-2">
            {(list.data?.items ?? []).map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                onClick={() => {
                  setSelectedTicketId(ticket.id);
                  setConversationOpen(true);
                }}
                className={`block w-full rounded-md border p-3 text-left ${
                  ticket.id === selectedTicketId ? "border-violet-400 bg-violet-50/40" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{ticket.subject}</p>
                  <div className="flex items-center gap-2">
                    {ticket.has_unread_messages ? (
                      <Badge variant="destructive" className="gap-1">
                        <MessageCircle className="size-3" />
                        {ticket.unread_messages_count > 0 ? ticket.unread_messages_count : 1}
                      </Badge>
                    ) : null}
                    {ticket.is_escalated ? <Badge variant="destructive">Escalated</Badge> : null}
                    <Badge variant="outline">{ticket.priority}</Badge>
                    {(ticket.attachments?.length ?? 0) > 0 ? (
                      <Badge variant="secondary">{ticket.attachments?.length} file(s)</Badge>
                    ) : null}
                    <Badge variant={statusVariant(ticket.status)}>
                      {statusLabel(ticket.status)}
                    </Badge>
                  </div>
                </div>
                <p className="text-muted-foreground mt-1 text-sm">{ticket.description}</p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Raised by {ticket.reported_by?.name ?? "Unknown"} ({ticket.reported_by?.email ?? "No email"})
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {ticket.created_at ? new Date(ticket.created_at).toLocaleString() : ""}
                </p>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={conversationOpen && Boolean(selectedTicket)} onOpenChange={setConversationOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Conversation · {selectedTicket?.subject ?? "Support ticket"}</DialogTitle>
            <p className="text-muted-foreground text-xs">
              Contact: {selectedTicket?.reported_by?.name ?? "Unknown"} ({selectedTicket?.reported_by?.email ?? "No email"})
            </p>
          </DialogHeader>
          {selectedTicket ? (
            <div className="space-y-3">
              {(selectedTicket.attachments?.length ?? 0) > 0 ? (
                <div className="bg-muted/30 rounded-lg border p-3">
                  <p className="text-muted-foreground mb-2 text-xs font-medium">
                    Files from ticket submission
                  </p>
                  <SupportTicketAttachmentViewer
                    ticketId={selectedTicket.id}
                    attachments={selectedTicket.attachments ?? []}
                  />
                </div>
              ) : null}
              {messages.isLoading ? (
                <p className="text-muted-foreground flex items-center gap-2 text-sm">
                  <Loader2 className="size-4 animate-spin" />
                  Loading messages...
                </p>
              ) : messages.isError ? (
                <p className="text-sm text-destructive">Could not load conversation.</p>
              ) : (messages.data?.length ?? 0) === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No messages yet. Start a conversation with platform support.
                </p>
              ) : (
                <div className="max-h-[45vh] space-y-2 overflow-y-auto pr-1">
                  {(messages.data ?? []).map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.author?.is_platform ? "justify-start" : "justify-end"}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-3 py-2 ${
                          message.author?.is_platform
                            ? "bg-slate-100 text-slate-900"
                            : "bg-brand-gradient text-white"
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
                            <SupportTicketAttachmentViewer
                              ticketId={selectedTicket.id}
                              attachments={message.attachments ?? []}
                            />
                          </div>
                        ) : null}
                        <p
                          className={`mt-1 text-[11px] ${
                            message.author?.is_platform ? "text-slate-500" : "text-white/80"
                          }`}
                        >
                          {message.created_at ? new Date(message.created_at).toLocaleString() : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Input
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
                    type="button"
                    disabled={
                      createMessage.isPending ||
                      !selectedTicketId ||
                      (activeDraft.trim().length < 1 && activeReplyAttachments.length < 1)
                    }
                    onClick={() => void sendMessage()}
                  >
                    {createMessage.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                    Send
                  </Button>
                </div>
                {selectedTicketId ? (
                  <SupportTicketAttachmentPicker
                    variant="ticket"
                    ticketId={selectedTicketId}
                    pending={activeReplyAttachments}
                    onPendingChange={(next) =>
                      setPendingReplyAttachments((prev) => ({
                        ...prev,
                        [selectedTicketId]: next,
                      }))
                    }
                    disabled={createMessage.isPending}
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
