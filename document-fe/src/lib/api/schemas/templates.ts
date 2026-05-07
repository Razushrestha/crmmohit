import { z } from "zod";

/**
 * Shared schemas for Templates.
 *
 * Mirrors the `TemplateResource` / `TemplateDocumentResource` contract
 * defined in document-be. Keep in sync with `app/Http/Resources/Template*.php`.
 */

export const templateDocumentSchema = z.object({
  id: z.string().uuid(),
  /** Present when the line was added from the tenant document library. */
  document_library_item_id: z.string().uuid().nullish(),
  name: z.string(),
  category: z.string().nullable(),
  description: z.string().nullable(),
  is_required: z.boolean(),
  applies_to_primary: z.boolean(),
  applies_to_secondary: z.boolean(),
  accepted_formats: z.array(z.string()).nullable(),
  max_size_mb: z.number().int().positive(),
  position: z.number().int().nonnegative(),
  visibility_rules: z.record(z.string(), z.unknown()).nullable(),
});
export type TemplateDocument = z.infer<typeof templateDocumentSchema>;

export const templateSchema = z.object({
  id: z.string().uuid(),
  /** When set, template is shown only to orgs of this vertical; null = all orgs. */
  business_type: z.string().nullable().optional(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  default_due_days: z.number().int().positive(),
  reminder_schedule: z.array(z.number().int().positive()).nullable(),
  reminder_channels: z.array(z.enum(["email", "sms"])).optional(),
  /** Day offsets (after `sent_at`) the scheduler will use — includes platform defaults. */
  effective_reminder_schedule: z.array(z.number().int().positive()),
  reminder_uses_default: z.boolean(),
  reminder_channels_use_default: z.boolean().optional(),
  archived_at: z.string().nullable(),
  usage_count: z.number().int().nonnegative().optional(),
  created_at: z.string().nullable(),
  updated_at: z.string().nullable(),
  documents: z.array(templateDocumentSchema).nullish(),
});
export type Template = z.infer<typeof templateSchema>;

export const templateListSchema = z.array(templateSchema);
export type TemplateList = z.infer<typeof templateListSchema>;

const SUPPORTED_FORMATS = [
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "docx",
  "doc",
  "xlsx",
] as const;

export const templateDocumentInputSchema = z
  .object({
    name: z
      .string()
      .min(1, "Document name is required")
      .max(180, "Document name is too long"),
    category: z.string().max(120).optional().or(z.literal("")),
    description: z.string().max(1000).optional().or(z.literal("")),
    document_library_item_uuid: z.string().uuid().optional(),
    // Avoid `.default()` here — it breaks RHF because zod's "output" type
    // differs from the "input" type, which confuses zodResolver.
    is_required: z.boolean(),
    applies_to_primary: z.boolean(),
    applies_to_secondary: z.boolean(),
    accepted_formats: z
      .array(z.enum(SUPPORTED_FORMATS))
      .min(1, "Pick at least one accepted format"),
    max_size_mb: z.number().int().min(1).max(100),
  })
  .refine((d) => d.applies_to_primary || d.applies_to_secondary, {
    message: "Select at least Primary or Co-applicant.",
    path: ["applies_to_secondary"],
  });
export type TemplateDocumentInput = z.infer<typeof templateDocumentInputSchema>;

export const templateInputSchema = z.object({
  name: z
    .string()
    .min(1, "Template name is required")
    .max(180, "Template name is too long"),
  description: z.string().max(2000).optional().or(z.literal("")),
  default_due_days: z.number().int().min(1).max(365),
  /**
   * `null` or omitted → store null → job uses `portal.default_reminders`.
   * Non-empty array → custom day offsets (after send).
   */
  reminder_schedule: z
    .array(z.number().int().min(1).max(90))
    .max(20)
    .nullable()
    .optional(),
  reminder_channels: z.array(z.enum(["email", "sms"])).min(1).optional(),
  documents: z
    .array(templateDocumentInputSchema)
    .min(1, "A template needs at least one document"),
});
export type TemplateInput = z.infer<typeof templateInputSchema>;

const templateDocumentFormRowSchema = templateDocumentInputSchema.merge(
  z.object({
    /** Same UUID as document library item `id` (form-local alias). */
    document_library_item_id: z.string().uuid().optional(),
  }),
);

/** Form only: `reminder_schedule` is always a number list (use `[]` = platform default on save). */
export const templateFormSchema = z.object({
  name: templateInputSchema.shape.name,
  description: templateInputSchema.shape.description,
  default_due_days: templateInputSchema.shape.default_due_days,
  reminder_schedule: z.array(z.number().int().min(1).max(90)).max(20),
  reminder_channels: z.array(z.enum(["email", "sms"])).min(1),
  documents: z.array(templateDocumentFormRowSchema).min(1, "A template needs at least one document"),
});
export type TemplateFormValues = z.infer<typeof templateFormSchema>;
