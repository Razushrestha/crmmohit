"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import type {
  CreateSupportTicketInput,
  SupportTicketAttachment,
  SupportTicketMessage,
  SupportTicket,
  SupportTicketList,
  SupportTicketStatus,
} from "@/lib/api/schemas/support";

export const supportTicketKeys = {
  list: (status?: SupportTicketStatus | "all") => ["support-tickets", status ?? "all"] as const,
  messages: (ticketId: string) => ["support-ticket-messages", ticketId] as const,
};

export function useSupportTickets(options?: {
  status?: SupportTicketStatus | "all";
  enabled?: boolean;
}) {
  const status = options?.status ?? "all";
  const enabled = options?.enabled ?? true;

  return useQuery({
    queryKey: supportTicketKeys.list(status),
    enabled,
    queryFn: () => {
      const q =
        status === "all" ? "" : `?status=${encodeURIComponent(status)}`;
      return http<SupportTicketList>(`/api/support/tickets${q}`);
    },
    staleTime: 15_000,
    refetchInterval: 10_000,
  });
}

export function useCreateSupportTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSupportTicketInput) =>
      http<SupportTicket>("/api/support/tickets", {
        method: "POST",
        body: input,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["support-tickets"] });
    },
  });
}

export function useSupportTicketMessages(ticketId: string | null, enabled = true) {
  return useQuery({
    queryKey: supportTicketKeys.messages(ticketId ?? "none"),
    enabled: Boolean(ticketId) && enabled,
    queryFn: async () => {
      const data = await http<{ items: SupportTicketMessage[] }>(
        `/api/support/tickets/${ticketId}/messages`,
      );
      return data.items;
    },
    staleTime: 5_000,
    refetchInterval: 10_000,
  });
}

export function useCreateSupportTicketMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      ticketId,
      body,
      attachments,
    }: {
      ticketId: string;
      body: string;
      attachments?: SupportTicketAttachment[];
    }) =>
      http<SupportTicketMessage>(`/api/support/tickets/${ticketId}/messages`, {
        method: "POST",
        body:
          attachments !== undefined && attachments.length > 0
            ? { body, attachments }
            : { body },
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: supportTicketKeys.messages(vars.ticketId) });
    },
  });
}
