import { z } from "zod";

export const tenantAuditPresentationSchema = z.object({
  title: z.string(),
  subtitle: z.string().nullable().optional(),
  reason: z.string().nullable().optional(),
  status_transition: z
    .object({
      from: z.string(),
      to: z.string(),
      scope: z.string(),
    })
    .nullable()
    .optional(),
  severity: z.enum(["critical", "warning", "success", "info"]),
  actor_kind: z.enum(["admin", "applicant", "system"]),
  deep_link: z
    .object({
      request_uuid: z.string(),
      document_uuid: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});

export type TenantAuditPresentation = z.infer<typeof tenantAuditPresentationSchema>;

export const tenantAuditItemSchema = z.object({
  id: z.string().uuid(),
  action: z.string(),
  summary: z.string().optional(),
  presentation: tenantAuditPresentationSchema.optional(),
  entity_type: z.string().nullable().optional(),
  entity_id: z.string().nullable().optional(),
  actor_type: z.string().nullable().optional(),
  actor_label: z.string().nullable().optional(),
  actor_role: z.string().nullable().optional(),
  metadata: z.unknown().nullable().optional(),
  before_state: z.unknown().nullable().optional(),
  after_state: z.unknown().nullable().optional(),
  ip_address: z.string().nullable().optional(),
  user_agent: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  actor: z
    .object({
      id: z.string().uuid().nullable().optional(),
      name: z.string().nullable().optional(),
      email: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});

export const tenantAuditListSchema = z.object({
  items: z.array(tenantAuditItemSchema),
  meta: z.object({
    current_page: z.number().int().positive(),
    last_page: z.number().int().positive(),
    total: z.number().int().min(0),
    per_page: z.number().int().positive(),
  }),
});

export type TenantAuditList = z.infer<typeof tenantAuditListSchema>;
export type TenantAuditItem = z.infer<typeof tenantAuditItemSchema>;
