import "server-only";

import { z } from "zod";

import { apiFetch, MUTATION_UPSTREAM_TIMEOUT_MS } from "./client";
import {
  dashboardRangeSchema,
  requestMetricsSchema,
  type DashboardRange,
  type RequestMetrics,
} from "./schemas/metrics";
import {
  commentSchema,
  bulkTransitionInputSchema,
  bulkTransitionResultSchema,
  createRequestInputSchema,
  documentRequestListSchema,
  documentRequestSchema,
  documentSchema,
  documentFileSchema,
  reviewInputSchema,
  transitionInputSchema,
  type CreateCommentInput,
  type CreateRequestInput,
  type BulkTransitionInput,
  type ReviewInput,
  type TransitionInput,
  type SendRequestReminderInput,
  type UpdateRequestRemindersInput,
  type PatchDocumentRequestInput,
  type AddRequestDocumentInput,
  sendRequestReminderInputSchema,
  addRequestDocumentInputSchema,
  updateRequestRemindersInputSchema,
  patchDocumentRequestInputSchema,
  fileDownloadUrlResultSchema,
  documentMetadataExtractionSchema,
  metadataExtractionListSchema,
  presignedUploadResultSchema,
} from "./schemas/requests";

export const requestListQuerySchema = z.object({
  state: z.string().optional(),
  broker: z.string().uuid().optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
  per_page: z.coerce.number().int().min(1).max(100).optional(),
  range: dashboardRangeSchema.optional(),
});
export type RequestListQuery = z.infer<typeof requestListQuerySchema>;
export type { RequestMetrics };

const listCommentsSchema = z.array(commentSchema);

export type { PresignedUploadResult } from "./schemas/requests";

export const requestsApi = {
  list(bearerToken: string, query: RequestListQuery = {}) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/requests",
      bearerToken,
      searchParams: {
        state: query.state ?? undefined,
        broker: query.broker ?? undefined,
        q: query.q ?? undefined,
        page: query.page ?? undefined,
        per_page: query.per_page ?? 50,
        range: query.range ?? undefined,
      },
      schema: documentRequestListSchema,
    });
  },

  metrics(bearerToken: string, options?: { range?: DashboardRange }) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/requests/metrics",
      bearerToken,
      searchParams: {
        range: options?.range ?? undefined,
      },
      schema: requestMetricsSchema,
    });
  },

  show(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/requests/${uuid}`,
      bearerToken,
      schema: documentRequestSchema,
    });
  },

  portalLink(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/requests/${uuid}/portal-link`,
      bearerToken,
      schema: z.object({ url: z.string().url() }),
    });
  },

  remove(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/requests/${uuid}`,
      bearerToken,
      schema: z.object({ deleted: z.boolean() }),
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  create(bearerToken: string, input: CreateRequestInput) {
    const parsed = createRequestInputSchema.parse(input);
    return apiFetch({
      method: "POST",
      path: "/api/v1/requests",
      bearerToken,
      body: parsed,
      schema: documentRequestSchema,
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  transition(bearerToken: string, uuid: string, input: TransitionInput) {
    const parsed = transitionInputSchema.parse(input);
    return apiFetch({
      method: "POST",
      path: `/api/v1/requests/${uuid}/transition`,
      bearerToken,
      body: parsed,
      schema: documentRequestSchema,
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  updateReminders(
    bearerToken: string,
    uuid: string,
    input: UpdateRequestRemindersInput,
  ) {
    const parsed = updateRequestRemindersInputSchema.parse(input);
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/requests/${uuid}/reminders`,
      bearerToken,
      body: parsed,
      schema: documentRequestSchema,
    });
  },

  patch(bearerToken: string, uuid: string, input: PatchDocumentRequestInput) {
    const parsed = patchDocumentRequestInputSchema.parse(input);
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/requests/${uuid}`,
      bearerToken,
      body: parsed,
      schema: documentRequestSchema,
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  resendInvitation(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/requests/${uuid}/resend-invitation`,
      bearerToken,
      schema: z.object({ resent: z.boolean() }),
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  sendReminder(bearerToken: string, uuid: string, input: SendRequestReminderInput) {
    const parsed = sendRequestReminderInputSchema.parse(input);
    return apiFetch({
      method: "POST",
      path: `/api/v1/requests/${uuid}/send-reminder`,
      bearerToken,
      body: parsed,
      schema: z.object({ sent: z.boolean() }),
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  listComments(
    bearerToken: string,
    uuid: string,
    query?: { kind?: "comment" | "system" | "portal" | "all" },
  ) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/requests/${uuid}/comments`,
      bearerToken,
      searchParams: {
        kind: query?.kind && query.kind !== "all" ? query.kind : undefined,
      },
      schema: listCommentsSchema,
    });
  },

  bulkTransition(bearerToken: string, input: BulkTransitionInput) {
    const parsed = bulkTransitionInputSchema.parse(input);
    return apiFetch({
      method: "POST",
      path: "/api/v1/requests/bulk-transition",
      bearerToken,
      body: parsed,
      schema: bulkTransitionResultSchema,
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  createComment(bearerToken: string, uuid: string, input: CreateCommentInput) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/requests/${uuid}/comments`,
      bearerToken,
      body: input,
      schema: commentSchema,
    });
  },

  addDocument(bearerToken: string, uuid: string, input: AddRequestDocumentInput) {
    const parsed = addRequestDocumentInputSchema.parse(input);
    return apiFetch({
      method: "POST",
      path: `/api/v1/requests/${uuid}/documents`,
      bearerToken,
      body: parsed,
      schema: documentSchema,
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },
} as const;

export const documentsApi = {
  show(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/documents/${uuid}`,
      bearerToken,
      schema: documentSchema,
    });
  },

  downloadUrl(
    bearerToken: string,
    uuid: string,
    disposition?: string | null,
  ) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/documents/${uuid}/download-url`,
      bearerToken,
      searchParams: {
        disposition:
          disposition === "attachment" ? "attachment" : undefined,
      },
      schema: fileDownloadUrlResultSchema,
    });
  },

  review(bearerToken: string, uuid: string, input: ReviewInput) {
    const parsed = reviewInputSchema.parse(input);
    return apiFetch({
      method: "POST",
      path: `/api/v1/documents/${uuid}/review`,
      bearerToken,
      body: parsed,
      schema: documentSchema,
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  destroy(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/documents/${uuid}`,
      bearerToken,
      schema: z.object({ cleared: z.boolean() }),
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  issueUploadUrl(
    bearerToken: string,
    uuid: string,
    body: { filename: string; content_type: string; size_bytes: number },
  ) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/documents/${uuid}/upload-url`,
      bearerToken,
      body,
      schema: presignedUploadResultSchema,
    });
  },

  finaliseUpload(
    bearerToken: string,
    uuid: string,
    body: {
      storage_path: string;
      filename: string;
      mime_type: string;
      size_bytes: number;
      sha256?: string;
    },
  ) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/documents/${uuid}/files`,
      bearerToken,
      body,
      schema: documentFileSchema,
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  metadata(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/documents/${uuid}/metadata`,
      bearerToken,
      schema: documentMetadataExtractionSchema.nullable(),
    });
  },

  updateMetadataOverride(
    bearerToken: string,
    uuid: string,
    body: { override_data: Record<string, string>; override_reason: string },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/documents/${uuid}/metadata`,
      bearerToken,
      body,
      schema: documentMetadataExtractionSchema,
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  reprocessMetadata(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/documents/${uuid}/metadata/reprocess`,
      bearerToken,
      schema: z.object({ queued: z.boolean() }),
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },

  listMetadataExtractions(
    bearerToken: string,
    query: {
      page?: number;
      per_page?: number;
      filter?: "all" | "low_confidence" | "failed";
      max_confidence?: number;
    } = {},
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/document-metadata/extractions",
      bearerToken,
      searchParams: {
        page: query.page,
        per_page: query.per_page ?? 25,
        filter: query.filter,
        max_confidence: query.max_confidence,
      },
      schema: metadataExtractionListSchema,
    });
  },

  listFilenameTemplates(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/document-metadata/filename-templates",
      bearerToken,
      schema: z.array(
        z.object({
          document_type: z.string(),
          template: z.string(),
          is_active: z.boolean(),
          scope: z.enum(["admin", "organization_default"]),
        }),
      ),
    });
  },

  upsertFilenameTemplate(
    bearerToken: string,
    body: { document_type: string; template: string; is_active?: boolean },
  ) {
    return apiFetch({
      method: "PUT",
      path: "/api/v1/document-metadata/filename-templates",
      bearerToken,
      body,
      schema: z.object({
        document_type: z.string(),
        template: z.string(),
        is_active: z.boolean(),
      }),
      timeoutMs: MUTATION_UPSTREAM_TIMEOUT_MS,
    });
  },
} as const;
