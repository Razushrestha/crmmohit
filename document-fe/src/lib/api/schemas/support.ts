import { z } from "zod";

export const supportTicketStatusSchema = z.preprocess(
  (value) => {
    if (value === null || value === undefined) return "not_started";
    if (typeof value !== "string") return value;
    const normalized = value.trim().toLowerCase();
    if (
      normalized === "not_started" ||
      normalized === "deferred" ||
      normalized === "in_progress" ||
      normalized === "completed" ||
      normalized === "cancelled"
    ) {
      return normalized;
    }
    return "not_started";
  },
  z.enum(["not_started", "deferred", "in_progress", "completed", "cancelled"]),
);
export type SupportTicketStatus = z.infer<typeof supportTicketStatusSchema>;

export const supportTicketPrioritySchema = z.preprocess(
  (value) => {
    if (value === null || value === undefined) return "medium";
    if (typeof value !== "string") return value;
    const normalized = value.trim().toLowerCase();
    if (normalized === "high" || normalized === "medium" || normalized === "low") {
      return normalized;
    }
    return "medium";
  },
  z.enum(["high", "medium", "low"]),
);
export type SupportTicketPriority = z.infer<typeof supportTicketPrioritySchema>;

export const supportTicketAttachmentSchema = z.object({
  storage_path: z.string().min(1),
  filename: z.string().min(1),
  mime_type: z.string().min(1),
  size_bytes: z.number().int().positive(),
});
export type SupportTicketAttachment = z.infer<typeof supportTicketAttachmentSchema>;

/** Short-lived GET URL from support attachment download-url endpoints. */
export const supportTicketAttachmentDownloadSchema = z.object({
  url: z.string().url(),
  method: z.literal("GET"),
  expires_at: z.string(),
  storage_path: z.string(),
});
export type SupportTicketAttachmentDownload = z.infer<typeof supportTicketAttachmentDownloadSchema>;

export const supportTicketSchema = z.object({
  id: z.string().min(1),
  organization: z
    .object({
      id: z.string().min(1),
      name: z.string().default("Unknown"),
    })
    .nullable(),
  request: z
    .object({
      id: z.string().min(1),
      reference: z.string().default(""),
    })
    .nullable(),
  reported_by: z
    .object({
      id: z.string().min(1),
      name: z.string().default("Unknown"),
      email: z.string(),
    })
    .nullable(),
  assigned_to: z
    .object({
      id: z.string().min(1),
      name: z.string().default("Unknown"),
      email: z.string(),
    })
    .nullable(),
  subject: z.string(),
  description: z.string(),
  attachments: z.array(supportTicketAttachmentSchema).optional().default([]),
  has_unread_messages: z.coerce.boolean().default(false),
  unread_messages_count: z.coerce.number().int().nonnegative().default(0),
  status: supportTicketStatusSchema,
  priority: supportTicketPrioritySchema,
  is_escalated: z.coerce.boolean(),
  resolution_note: z.string().nullable(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
});
export type SupportTicket = z.infer<typeof supportTicketSchema>;

export const supportTicketListSchema = z.object({
  items: z.array(supportTicketSchema),
  meta: z.object({
    current_page: z.coerce.number().int().min(1),
    last_page: z.coerce.number().int().min(1),
    total: z.coerce.number().int().min(0),
    per_page: z.coerce.number().int().min(1),
    status_counts: z.record(z.string(), z.coerce.number().int().min(0)).optional(),
  }),
});
export type SupportTicketList = z.infer<typeof supportTicketListSchema>;

export const createSupportTicketInputSchema = z
  .object({
    subject: z.string().min(3).max(180),
    description: z.string().max(5000).optional().default(""),
    attachments: z.array(supportTicketAttachmentSchema).max(10).optional(),
    request_uuid: z.string().uuid().optional(),
    is_escalated: z.boolean().optional(),
    priority: supportTicketPrioritySchema.optional(),
  })
  .superRefine((value, ctx) => {
    const descOk = value.description.trim().length >= 3;
    const attOk = (value.attachments?.length ?? 0) > 0;
    if (!descOk && !attOk) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide at least 3 characters of description or add an attachment.",
        path: ["description"],
      });
    }
  });
export type CreateSupportTicketInput = z.infer<typeof createSupportTicketInputSchema>;

export const createSupportTicketMessageInputSchema = z
  .object({
    body: z.string().max(5000).optional().default(""),
    attachments: z.array(supportTicketAttachmentSchema).max(10).optional(),
  })
  .superRefine((value, ctx) => {
    const bodyOk = value.body.trim().length >= 1;
    const attOk = (value.attachments?.length ?? 0) > 0;
    if (!bodyOk && !attOk) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide a message or at least one attachment.",
        path: ["body"],
      });
    }
  });
export type CreateSupportTicketMessageInput = z.infer<typeof createSupportTicketMessageInputSchema>;

export const supportTicketMessageSchema = z.object({
  id: z.string().min(1),
  body: z.string(),
  attachments: z.array(supportTicketAttachmentSchema).optional().default([]),
  author: z
    .object({
      id: z.string().min(1),
      name: z.string().default("Unknown"),
      email: z.string(),
      is_platform: z.coerce.boolean(),
    })
    .nullable(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
});
export type SupportTicketMessage = z.infer<typeof supportTicketMessageSchema>;

export const supportTicketMessageListSchema = z.object({
  items: z.array(supportTicketMessageSchema),
});
