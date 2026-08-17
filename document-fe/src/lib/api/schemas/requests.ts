import { z } from "zod";

/**
 * S3 / R2 presign responses use a string→string map of extra headers. PHP may
 * encode an empty list as `[]` in JSON; the contract is an object `{}`.
 */
export const presignedHeadersSchema = z.preprocess(
  (v) => (Array.isArray(v) && (v as unknown[]).length === 0 ? {} : v),
  z.record(z.string(), z.string()),
);

/**
 * Shared schemas for document Requests.
 *
 * Mirrors `DocumentRequestResource` + `DocumentResource` + `DocumentFileResource`
 * in the backend. Keep names aligned with the backend API (snake_case in
 * payloads, camelCase only when wrapping into TS types).
 */

export const requestStateValueSchema = z.enum([
  "draft",
  "sent",
  "viewed",
  "in_progress",
  "awaiting_review",
  "completed",
  "rejected",
  "expired",
  "archived",
]);
export type RequestStateValue = z.infer<typeof requestStateValueSchema>;

export const requestStateSchema = z.object({
  value: requestStateValueSchema,
  label: z.string(),
  color: z.string(),
  is_terminal: z.boolean(),
});
export type RequestState = z.infer<typeof requestStateSchema>;

/** Presigned PUT to R2/S3 (internal + portal upload-url responses). */
export const presignedUploadResultSchema = z.object({
  url: z.string().url(),
  method: z.literal("PUT"),
  headers: presignedHeadersSchema,
  expires_at: z.string(),
  storage_path: z.string(),
});
export type PresignedUploadResult = z.infer<typeof presignedUploadResultSchema>;

/** Presigned GET to R2 (view / download). */
export const fileDownloadUrlResultSchema = z.object({
  url: z.string().url(),
  method: z.literal("GET"),
  headers: presignedHeadersSchema,
  expires_at: z.string(),
  storage_path: z.string(),
});
export type FileDownloadUrlResult = z.infer<typeof fileDownloadUrlResultSchema>;

export const documentMetadataExtractionSchema = z.object({
  id: z.string().uuid(),
  status: z.string(),
  document_type: z.string().nullable(),
  ocr_provider: z.string().nullable(),
  ai_provider: z.string().nullable(),
  extracted_data: z.record(z.string(), z.unknown()).default({}),
  override_data: z.record(z.string(), z.unknown()).default({}),
  resolved_data: z.record(z.string(), z.unknown()).default({}),
  confidence_scores: z.record(z.string(), z.number()).default({}),
  overall_confidence: z.number().nullable(),
  override_reason: z.string().nullable(),
  error_message: z.string().nullable(),
  processed_at: z.string().nullable(),
  overridden_at: z.string().nullable(),
  updated_at: z.string().nullable(),
});
export type DocumentMetadataExtraction = z.infer<typeof documentMetadataExtractionSchema>;

export const metadataExtractionListItemSchema = z.object({
  id: z.string().uuid(),
  status: z.string(),
  document_type: z.string().nullable(),
  overall_confidence: z.number().nullable(),
  error_message: z.string().nullable(),
  processed_at: z.string().nullable(),
  updated_at: z.string().nullable(),
  document_uuid: z.string().uuid().nullable(),
  document_name: z.string().nullable(),
  request_uuid: z.string().uuid().nullable(),
  request_reference: z.string().nullable(),
  primary_applicant_name: z.string().nullable(),
});
export type MetadataExtractionListItem = z.infer<typeof metadataExtractionListItemSchema>;

export const metadataExtractionListSchema = z.object({
  items: z.array(metadataExtractionListItemSchema),
  meta: z.object({
    current_page: z.number().int().positive(),
    last_page: z.number().int().positive(),
    total: z.number().int().min(0),
    per_page: z.number().int().positive(),
  }),
});
export type MetadataExtractionList = z.infer<typeof metadataExtractionListSchema>;

export const documentFileSchema = z.object({
  id: z.string().uuid(),
  version: z.number().int().positive(),
  is_active: z.boolean(),
  filename: z.string(),
  mime_type: z.string(),
  size_bytes: z.number().int().nonnegative(),
  virus_scan_status: z.string(),
  uploaded_at: z.string().nullable(),
  // Laravel can emit this key with JSON `null` when the relation is loaded
  // but the uploader is missing; `.optional()` alone only allows omission.
  uploaded_by: z
    .object({
      id: z.string().uuid().nullable(),
      name: z.string().nullable(),
    })
    .nullish(),
});
export type DocumentFile = z.infer<typeof documentFileSchema>;

export const documentStatusSchema = z.enum([
  "requested",
  "submitted",
  "approved",
  "rejected",
  "not_applicable",
]);
export type DocumentStatus = z.infer<typeof documentStatusSchema>;

export const documentSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  category: z.string().nullable(),
  description: z.string().nullable(),
  is_required: z.boolean(),
  applies_to_primary: z.boolean(),
  applies_to_secondary: z.boolean(),
  accepted_formats: z.array(z.string()).nullable(),
  max_size_mb: z.number().int().positive(),
  position: z.number().int().nonnegative(),
  status: documentStatusSchema,
  reject_reason: z.string().nullable(),
  approved_at: z.string().nullable(),
  rejected_at: z.string().nullable(),
  created_at: z.string().nullable(),
  active_file: documentFileSchema.nullable().optional(),
  files: z.array(documentFileSchema).nullish(),
});
export type RequestDocument = z.infer<typeof documentSchema>;

export const commentSchema = z.object({
  id: z.string().uuid(),
  kind: z.string(),
  body: z.string(),
  meta: z.record(z.string(), z.unknown()).nullable(),
  document_id: z.string().uuid().nullable(),
  author: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
    })
    .nullish(),
  created_at: z.string().nullable(),
});
export type Comment = z.infer<typeof commentSchema>;

export const applicantSummarySchema = z.object({
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
});

export const documentRequestSchema = z.object({
  id: z.string().uuid(),
  /** Human-friendly handle for lists (e.g. REQ-1A2B3C) — not the canonical id. */
  reference: z.string(),
  is_overdue: z.boolean(),
  template_id: z.string().uuid().nullable(),
  template_name: z.string().nullable(),
  state: requestStateSchema,
  primary_applicant: applicantSummarySchema,
  has_secondary_applicant: z.boolean(),
  secondary_applicant: applicantSummarySchema.nullish(),
  loan_scenario: z.string().nullable(),
  notes: z.string().nullable(),
  assigned_broker: z
    .object({
      id: z.string().uuid().nullable(),
      name: z.string().nullable(),
      email: z.string().nullable(),
    })
    .nullish(),
  created_by: z
    .object({
      id: z.string().uuid().nullable(),
      name: z.string().nullable(),
    })
    .nullish(),
  due_at: z.string().nullable(),
  allow_portal_upload_after_due_at: z.boolean().nullable(),
  sent_at: z.string().nullable(),
  viewed_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  expired_at: z.string().nullable(),
  created_at: z.string().nullable(),
  updated_at: z.string().nullable(),
  reminder_schedule_override: z.array(z.number().int().positive()).nullable().optional(),
  reminder_channels_override: z.array(z.enum(["email", "sms"])).nullable().optional(),
  escalation_after_days_override: z.number().int().positive().nullable().optional(),
  escalation_recipient_override: z.enum(["request_owner", "admin"]).nullable().optional(),
  effective_reminder_schedule: z.array(z.number().int().positive()).optional(),
  effective_reminder_channels: z.array(z.enum(["email", "sms"])).optional(),
  /** Portal `kind=portal` comments (applicant messages). */
  applicant_message_count: z.number().int().nonnegative().optional(),
  documents: z.array(documentSchema).nullish(),
  comments: z.array(commentSchema).nullish(),
  progress: z
    .object({
      total: z.number().int().nonnegative(),
      submitted: z.number().int().nonnegative(),
      approved: z.number().int().nonnegative(),
      percent: z.number().int().min(0).max(100),
      required_total: z.number().int().nonnegative(),
      required_approved: z.number().int().nonnegative(),
      required_percent: z.number().int().min(0).max(100),
      missing_required: z.number().int().nonnegative(),
    })
    .nullish(),
});
export type DocumentRequest = z.infer<typeof documentRequestSchema>;

export const documentRequestListSchema = z.object({
  items: z.array(documentRequestSchema),
  meta: z.object({
    current_page: z.number().int().positive(),
    last_page: z.number().int().positive(),
    total: z.number().int().min(0),
    per_page: z.number().int().positive(),
  }),
});

export const createRequestInputSchema = z
  .object({
    template_uuid: z.string().uuid().optional(),
    assigned_broker_uuid: z.string().uuid().optional(),
    due_at: z.string().datetime({ message: "Choose a deadline date and time." }),
    allow_portal_upload_after_due_at: z.boolean(),
    primary_applicant: z.object({
      name: z.string().min(1, "Applicant name is required").max(180),
      email: z.string().email("Enter a valid email").optional().or(z.literal("")),
      phone: z.string().max(32).optional().or(z.literal("")),
      loan_scenario: z.string().max(120).optional().or(z.literal("")),
      notes: z.string().max(2000).optional().or(z.literal("")),
    }),
    has_secondary_applicant: z.boolean(),
    secondary_applicant: z
      .object({
        name: z.string().max(180).optional().or(z.literal("")),
        email: z.string().email().optional().or(z.literal("")),
        phone: z.string().max(32).optional().or(z.literal("")),
      })
      .optional(),
    documents: z
      .array(
        z
          .object({
            name: z.string().min(1).max(180),
            category: z.string().max(120).optional().or(z.literal("")),
            description: z.string().max(1000).optional().or(z.literal("")),
            is_required: z.boolean(),
            applies_to_primary: z.boolean(),
            applies_to_secondary: z.boolean(),
            accepted_formats: z.array(z.string()).optional(),
            max_size_mb: z.number().int().min(1).max(100),
            document_library_item_uuid: z.string().uuid().optional(),
          })
          .refine(
            (d) => d.applies_to_primary || d.applies_to_secondary,
            {
              message: "Select at least Primary or Co-applicant.",
              path: ["applies_to_secondary"],
            },
          ),
      )
      .optional(),
  })
  .refine(
    (v) =>
      Boolean(v.template_uuid) || (v.documents && v.documents.length > 0),
    {
      message: "Pick a template or add at least one manual document.",
      path: ["documents"],
    },
  );
export type CreateRequestInput = z.infer<typeof createRequestInputSchema>;

export const transitionInputSchema = z.object({
  target: requestStateValueSchema,
  reason: z.string().max(1000).optional(),
  confirm_send: z.boolean().optional(),
});
export type TransitionInput = z.infer<typeof transitionInputSchema>;

export const updateRequestRemindersInputSchema = z.object({
  reminder_schedule_override: z.array(z.number().int().min(1).max(90)).nullable().optional(),
  reminder_channels_override: z.array(z.enum(["email", "sms"])).min(1).nullable().optional(),
  escalation_after_days_override: z.number().int().min(1).max(180).nullable().optional(),
  escalation_recipient_override: z.enum(["request_owner", "admin"]).nullable().optional(),
});
export type UpdateRequestRemindersInput = z.infer<typeof updateRequestRemindersInputSchema>;

export const patchDocumentRequestInputSchema = z.object({
  due_at: z.union([z.string().min(1), z.null()]),
});
export type PatchDocumentRequestInput = z.infer<typeof patchDocumentRequestInputSchema>;

export const sendRequestReminderInputSchema = z.object({
  channels: z.array(z.enum(["email", "sms"])).min(1),
});
export type SendRequestReminderInput = z.infer<typeof sendRequestReminderInputSchema>;

export const bulkTransitionInputSchema = z.object({
  uuids: z.array(z.string().uuid()).min(1).max(100),
  target: requestStateValueSchema,
  reason: z.string().max(1000).optional(),
});
export type BulkTransitionInput = z.infer<typeof bulkTransitionInputSchema>;

export const bulkTransitionResultSchema = z.object({
  succeeded: z.array(z.string().uuid()),
  failed: z.array(
    z.object({
      uuid: z.string().uuid(),
      code: z.string(),
      message: z.string(),
    }),
  ),
});
export type BulkTransitionResult = z.infer<typeof bulkTransitionResultSchema>;

export const reviewDecisionSchema = z.enum([
  "approved",
  "rejected",
  "replacement_requested",
]);
export const reviewInputSchema = z
  .object({
    decision: reviewDecisionSchema,
    reason: z.string().max(1000).optional(),
  })
  .refine(
    (v) =>
      v.decision === "approved" ||
      (typeof v.reason === "string" && v.reason.trim().length > 0),
    { message: "Please provide a reason.", path: ["reason"] },
  );
export type ReviewInput = z.infer<typeof reviewInputSchema>;

export const createCommentInputSchema = z.object({
  body: z.string().min(1, "Comment cannot be empty").max(4000),
  document_uuid: z.string().uuid().optional(),
  audience: z.enum(["team", "applicant"]).optional(),
});
export type CreateCommentInput = z.infer<typeof createCommentInputSchema>;

export const addRequestDocumentInputSchema = z
  .object({
    name: z.string().min(1).max(180),
    category: z.string().max(120).optional().or(z.literal("")),
    description: z.string().max(1000).optional().or(z.literal("")),
    is_required: z.boolean().optional(),
    applies_to_primary: z.boolean(),
    applies_to_secondary: z.boolean(),
    accepted_formats: z.array(z.string().min(1).max(20)).optional().nullable(),
    max_size_mb: z.number().int().min(1).max(100).optional(),
    notify_channels: z.array(z.enum(["email", "sms"])).min(1).optional(),
  })
  .refine((v) => v.applies_to_primary || v.applies_to_secondary, {
    message: "Select at least primary or co-applicant.",
    path: ["applies_to_secondary"],
  });
export type AddRequestDocumentInput = z.infer<typeof addRequestDocumentInputSchema>;
