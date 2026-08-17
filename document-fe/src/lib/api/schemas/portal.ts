import { z } from "zod";

import { commentSchema, presignedHeadersSchema, requestStateSchema } from "./requests";

/**
 * Schemas for the applicant-facing portal surface. Mirrors
 * `App\\Http\\Resources\\Portal\\PortalRequestResource` in the backend —
 * a narrower view than the internal broker resource (no notes,
 * assigned_broker, secondary applicant contact, etc.).
 */

export const portalDocumentStatusSchema = z.enum([
  "requested",
  "submitted",
  "approved",
  "rejected",
  "not_applicable",
]);
export type PortalDocumentStatus = z.infer<typeof portalDocumentStatusSchema>;

const portalActiveFileSchema = z
  .object({
    filename: z.string(),
    size_bytes: z.number().int().nonnegative(),
    uploaded_at: z.string().nullable(),
    virus_scan_status: z.string(),
  })
  .nullable();

export const portalDocumentSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  category: z.string().nullable(),
  description: z.string().nullable(),
  is_required: z.boolean(),
  accepted_formats: z.array(z.string()).nullable(),
  max_size_mb: z.number().int().positive(),
  position: z.number().int().nonnegative(),
  status: portalDocumentStatusSchema,
  reject_reason: z.string().nullable(),
  active_file: portalActiveFileSchema.optional(),
});
export type PortalDocument = z.infer<typeof portalDocumentSchema>;

export const portalAccessMetaSchema = z.object({
  unlocked: z.boolean(),
  /** True when the broker opened a read-only preview; clients use applicant magic links. */
  is_staff_preview: z.boolean().default(false),
  next_step: z.enum(["otp", "consent"]).nullable(),
  terms_url: z.string().url(),
  privacy_url: z.string().url(),
  can_use_email: z.boolean(),
  can_use_sms: z.boolean(),
  masked_email: z.string().nullable(),
  masked_phone: z.string().nullable(),
  document_actions_blocked_by_due_date: z.boolean().optional(),
});

export const portalOtpStartInputSchema = z.object({
  channel: z.enum(["email", "sms"]),
  /** When omitted, Laravel sends OTP to the email/phone already on file for the request. */
  value: z.string().max(255).optional(),
});
export const portalOtpVerifyInputSchema = z.object({
  code: z.string().min(4).max(12).regex(/^[0-9]+$/),
});
export const portalConsentInputSchema = z.object({
  terms_accepted: z.boolean().refine((v) => v === true),
  privacy_accepted: z.boolean().refine((v) => v === true),
});

export const portalOtpSentResultSchema = z.object({
  sent: z.literal(true),
  expires_in_seconds: z.number().int().positive(),
});
export const portalOtpVerifyResultSchema = z.object({
  verified: z.literal(true),
});
export const portalConsentResultSchema = z.object({
  recorded: z.boolean(),
  already_recorded: z.boolean().optional(),
});

export const portalStoreCommentInputSchema = z.object({
  body: z.string().min(1, "Add a message").max(4000),
});
export type PortalStoreCommentInput = z.infer<typeof portalStoreCommentInputSchema>;

export const portalRequestSchema = z.object({
  id: z.string().uuid(),
  state: requestStateSchema,
  organization_name: z.string().optional(),
  primary_applicant_name: z.string(),
  template_name: z.string().nullable(),
  due_at: z.string().nullable(),
  sent_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  portal: portalAccessMetaSchema,
  documents: z.array(portalDocumentSchema).default([]),
  comments: z.array(commentSchema).optional(),
  progress: z.object({
    total: z.number().int().nonnegative(),
    submitted: z.number().int().nonnegative(),
    approved: z.number().int().nonnegative(),
    percent: z.number().int().min(0).max(100),
  }),
});
export type PortalRequest = z.infer<typeof portalRequestSchema>;

export const portalPresignedResultSchema = z.object({
  url: z.string().url(),
  method: z.literal("PUT"),
  headers: presignedHeadersSchema,
  expires_at: z.string(),
  storage_path: z.string(),
});
export type PortalPresignedUploadResult = z.infer<
  typeof portalPresignedResultSchema
>;

export const portalIssueUploadSchema = z.object({
  filename: z.string().min(1).max(255),
  content_type: z.string().min(1).max(160),
  size_bytes: z
    .number()
    .int()
    .positive()
    .max(100 * 1024 * 1024),
});
export type PortalIssueUploadInput = z.infer<typeof portalIssueUploadSchema>;

export const portalFinaliseUploadSchema = z.object({
  storage_path: z.string().min(1).max(512),
  filename: z.string().min(1).max(255),
  mime_type: z.string().min(1).max(160),
  size_bytes: z.number().int().positive(),
  sha256: z.string().length(64).optional(),
});
export type PortalFinaliseUploadInput = z.infer<
  typeof portalFinaliseUploadSchema
>;
