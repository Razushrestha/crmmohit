import "server-only";

import { apiFetch, UPSTREAM_UPLOAD_TIMEOUT_MS } from "./client";
import { presignedUploadResultSchema } from "./schemas/requests";
import {
  createSupportTicketInputSchema,
  createSupportTicketMessageInputSchema,
  supportTicketAttachmentDownloadSchema,
  supportTicketAttachmentSchema,
  supportTicketMessageListSchema,
  supportTicketMessageSchema,
  supportTicketListSchema,
  supportTicketSchema,
  type CreateSupportTicketInput,
  type CreateSupportTicketMessageInput,
} from "./schemas/support";

export const supportApi = {
  list(
    bearerToken: string,
    query: { page?: number; per_page?: number; status?: string } = {},
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/support/tickets",
      bearerToken,
      searchParams: {
        page: query.page ?? 1,
        per_page: query.per_page ?? 20,
        status: query.status?.trim() || undefined,
      },
      schema: supportTicketListSchema,
    });
  },

  create(bearerToken: string, input: CreateSupportTicketInput) {
    const parsed = createSupportTicketInputSchema.parse(input);
    return apiFetch({
      method: "POST",
      path: "/api/v1/support/tickets",
      bearerToken,
      body: parsed,
      schema: supportTicketSchema,
    });
  },

  listMessages(bearerToken: string, ticketId: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/support/tickets/${ticketId}/messages`,
      bearerToken,
      schema: supportTicketMessageListSchema,
    });
  },

  createMessage(bearerToken: string, ticketId: string, input: CreateSupportTicketMessageInput) {
    const parsed = createSupportTicketMessageInputSchema.parse(input);
    return apiFetch({
      method: "POST",
      path: `/api/v1/support/tickets/${ticketId}/messages`,
      bearerToken,
      body: parsed,
      schema: supportTicketMessageSchema,
    });
  },

  issueAttachmentUploadUrl(
    bearerToken: string,
    input: { filename: string; content_type: string; size_bytes: number; ticket_uuid?: string },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/support/tickets/attachments/upload-url",
      bearerToken,
      body: input,
      schema: presignedUploadResultSchema,
    });
  },

  uploadSupportTicketAttachment(bearerToken: string, formData: FormData) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/support/tickets/attachments/upload",
      bearerToken,
      body: formData,
      schema: supportTicketAttachmentSchema,
      timeoutMs: UPSTREAM_UPLOAD_TIMEOUT_MS,
    });
  },

  attachmentDownloadUrl(bearerToken: string, ticketId: string, storagePath: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/support/tickets/${ticketId}/attachments/download-url`,
      bearerToken,
      searchParams: { storage_path: storagePath },
      schema: supportTicketAttachmentDownloadSchema,
    });
  },
} as const;
