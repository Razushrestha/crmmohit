import { z } from "zod";

export const platformOrganizationSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  timezone: z.string(),
  retention_profile: z.string().nullish(),
  business_type: z.string().nullish(),
  business_category_uuid: z.string().uuid().nullish(),
  subscription_status: z.string().nullish(),
  subscription_plan: z.string().nullish(),
  plan_monthly_price_cents: z.number().int().nullish(),
  billing_cycle: z.string().nullish(),
  trial_ends_at: z.string().nullish(),
  subscribed_at: z.string().nullish(),
  subscription_canceled_at: z.string().nullish(),
  suspended_at: z.string().nullish(),
  team_member_limit: z.number().int().nullish(),
  health_score: z.number().int().nullish(),
  billing_email: z.string().nullish(),
  created_at: z.string().nullish(),
});
export type PlatformOrganization = z.infer<typeof platformOrganizationSchema>;

export const platformOrgListDataSchema = z.object({
  items: z.array(platformOrganizationSchema),
  meta: z.object({
    current_page: z.number().int().positive(),
    per_page: z.number().int().positive(),
    total: z.number().int().min(0),
    last_page: z.number().int().min(0),
  }),
});

export const platformOrganizationUsersSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      email: z.string().email(),
      phone: z.string().nullish(),
      roles: z.array(z.string()),
      last_login_at: z.string().nullish(),
      last_login_ip: z.string().nullish(),
    }),
  ),
  meta: z.object({
    total: z.number().int().nonnegative(),
  }),
});

export const platformOrganizationDocumentsSchema = z.object({
  kpis: z.object({
    total_requests: z.number().int().nonnegative(),
    active_requests: z.number().int().nonnegative(),
    overdue_requests: z.number().int().nonnegative(),
    total_documents: z.number().int().nonnegative(),
    approved_documents: z.number().int().nonnegative(),
  }),
  recent_requests: z.array(
    z.object({
      id: z.string().uuid(),
      template_name: z.string().nullish(),
      primary_applicant_name: z.string().nullish(),
      state: z.string(),
      updated_at: z.string().nullish(),
    }),
  ),
});

const platformMetaSchema = z.object({
  current_page: z.number().int().positive(),
  per_page: z.number().int().positive(),
  total: z.number().int().min(0),
  last_page: z.number().int().min(0),
});

export const platformAuditLogItemSchema = z.object({
  id: z.string().uuid(),
  action: z.string(),
  severity: z.enum(["info", "warning", "critical"]).default("info"),
  summary: z.string().optional(),
  entity_type: z.string().nullish(),
  entity_id: z.string().nullish(),
  target: z
    .object({
      type: z.string().nullish(),
      id: z.string().nullish(),
      name: z.string().nullish(),
    })
    .nullish(),
  actor_type: z.string().nullish(),
  actor_label: z.string().nullish(),
  actor_role: z.string().nullish(),
  metadata: z.unknown().nullish(),
  before_state: z.unknown().nullish(),
  after_state: z.unknown().nullish(),
  ip_address: z.string().nullish(),
  user_agent: z.string().nullish(),
  created_at: z.string().nullish(),
  organization: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
    })
    .nullish(),
  actor: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
      email: z.string().email().nullish(),
    })
    .nullish(),
});
export type PlatformAuditLogItem = z.infer<typeof platformAuditLogItemSchema>;

export const platformAuditLogListDataSchema = z.object({
  items: z.array(platformAuditLogItemSchema),
  meta: platformMetaSchema,
});

export const platformOperatorUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string().email(),
  is_platform: z.boolean(),
  roles: z.array(z.string()),
  last_login_at: z.string().nullish(),
  last_login_ip: z.string().nullish(),
  created_at: z.string().nullish(),
});
export type PlatformOperatorUser = z.infer<typeof platformOperatorUserSchema>;

export const platformOperatorListDataSchema = z.object({
  items: z.array(platformOperatorUserSchema),
  meta: platformMetaSchema,
});

export const platformDeletedDataSchema = z.object({
  deleted: z.literal(true),
});

export const platformTemplatePackSchema = z.object({
  id: z.string().uuid(),
  is_default: z.boolean().optional(),
  business_type: z.string().nullish(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullish(),
  default_due_days: z.number().int().nonnegative(),
  archived_at: z.string().nullish(),
  published_at: z.string().nullish(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
  documents: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      category: z.string().nullish(),
      description: z.string().nullish(),
      is_required: z.boolean(),
      position: z.number().int().nonnegative(),
    }),
  ),
});

export const platformTemplatePackListDataSchema = z.object({
  items: z.array(platformTemplatePackSchema),
});

export const platformIndustrySchema = z.object({
  id: z.string().uuid(),
  key: z.string(),
  label: z.string(),
  position: z.number().int().nonnegative(),
  is_active: z.boolean(),
  status: z.preprocess(
    (val) => (val === "archived" ? "archived" : "active"),
    z.enum(["active", "archived"]),
  ),
  template_count: z.number().int().nonnegative(),
});

export const platformIndustryTenantUsageSchema = z.object({
  blocking_tenant_count: z.number().int().nonnegative(),
  can_delete: z.boolean(),
});
export type PlatformIndustry = z.infer<typeof platformIndustrySchema>;

export const platformIndustryListDataSchema = z.object({
  items: z.array(platformIndustrySchema),
});

export const platformBlueprintCategorySchema = z.object({
  id: z.string().uuid(),
  is_default: z.boolean(),
  business_type: z.string().nullish(),
  name: z.string(),
  position: z.number().int().nonnegative(),
  status: z.string(),
  published_to_all_businesses: z.boolean().optional().default(false),
  visible_to_tenants: z.boolean().optional().default(false),
  linked_documents_count: z.number().int().nonnegative().optional(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
});

export const platformBlueprintCategoryListDataSchema = z.object({
  items: z.array(platformBlueprintCategorySchema),
});

export const platformBlueprintDocumentSchema = z.object({
  id: z.string().uuid(),
  is_default: z.boolean(),
  business_type: z.string().nullish(),
  name: z.string(),
  category: z.string().nullish(),
  default_description: z.string().nullish(),
  applies_to_primary: z.boolean(),
  applies_to_secondary: z.boolean(),
  accepted_formats: z.array(z.string()),
  max_size_mb: z.number().int().nonnegative(),
  status: z.string().nullish(),
  published_to_all_businesses: z.boolean().optional().default(false),
  position: z.number().int().nonnegative(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
});

export const platformBlueprintDocumentListDataSchema = z.object({
  items: z.array(platformBlueprintDocumentSchema),
});

export const platformDashboardTrendRowSchema = z.object({
  month: z.string(),
  new_tenants: z.number().int().nonnegative(),
  /** Upload count for the calendar month (same as documents_processed). */
  document_uploads: z.number().int().nonnegative(),
  documents_processed: z.number().int().nonnegative(),
  mrr_snapshot_cents: z.number().int().nonnegative(),
});

export const platformDashboardRevenueSeriesPointSchema = z.object({
  period_start: z.string(),
  mrr_cents: z.number().int().nonnegative(),
  arr_cents: z.number().int().nonnegative(),
});

export const platformDashboardDocVolumeSeriesPointSchema = z.object({
  period_start: z.string(),
  upload_count: z.number().int().nonnegative(),
});

export const platformDashboardCohortRowSchema = z.object({
  cohort_month: z.string(),
  cohort_size: z.number().int().nonnegative(),
  retention: z.array(
    z.object({
      month_offset: z.number().int().nonnegative(),
      rate_percent: z.number().nullable(),
    }),
  ),
});

export const platformDashboardChurnRiskSchema = z.object({
  organization_uuid: z.string().uuid(),
  organization_name: z.string(),
  score: z.number().int().nonnegative(),
  factors: z.array(
    z.object({
      code: z.string(),
      label: z.string(),
      weight: z.number().int(),
    }),
  ),
});

export const platformDashboardActivitySchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  occurred_at: z.string(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const platformDashboardAnomalySchema = z.object({
  severity: z.enum(["critical", "warning", "info"]),
  code: z.string(),
  title: z.string(),
  message: z.string(),
  trigger: z.string(),
  detected_at: z.string(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const platformDashboardOverviewSchema = z.object({
  kpis: z.object({
    active_tenants: z.number().int().nonnegative(),
    trial_tenants: z.number().int().nonnegative(),
    churned_last_30_days: z.number().int().nonnegative(),
    mrr_cents: z.number().int().nonnegative(),
    arr_cents: z.number().int().nonnegative(),
    revenue_growth_percent: z.number(),
    /** Legacy alias: uploads since local midnight today. */
    daily_document_volume: z.number().int().nonnegative(),
    /** Legacy alias: uploads since start of calendar month. */
    monthly_document_volume: z.number().int().nonnegative(),
    document_uploads_in_range: z.number().int().nonnegative(),
    document_uploads_today: z.number().int().nonnegative(),
    document_uploads_calendar_month: z.number().int().nonnegative(),
    ocr_success_rate_percent: z.number().nullable(),
    ocr_completed_in_period: z.number().int().nonnegative(),
    ocr_failed_in_period: z.number().int().nonnegative(),
    ocr_success_today: z.number().int().nonnegative(),
    ocr_failed_today: z.number().int().nonnegative(),
    ocr_queue_backlog: z.number().int().nonnegative(),
    storage_utilization_bytes: z.number().int().nonnegative(),
    support_open_items: z.number().int().nonnegative(),
  }),
  industry_segmentation: z.array(
    z.object({
      segment: z.string(),
      count: z.number().int().nonnegative(),
    }),
  ),
  trends: z.array(platformDashboardTrendRowSchema),
  revenue_series: z.array(platformDashboardRevenueSeriesPointSchema),
  document_volume_series: z.array(platformDashboardDocVolumeSeriesPointSchema),
  cohorts: z.array(platformDashboardCohortRowSchema),
  churn_risks: z.array(platformDashboardChurnRiskSchema),
  activity_feed: z.array(platformDashboardActivitySchema),
  anomaly_alerts: z.array(platformDashboardAnomalySchema),
  filter: z
    .object({
      range: z.string(),
      range_days: z.number().int().positive(),
      from: z.string(),
      to: z.string(),
      vertical_keys: z.array(z.string()).optional(),
      vertical_registry_empty: z.boolean().optional(),
      vertical_selection_empty: z.boolean().optional(),
    })
    .optional(),
});
export type PlatformDashboardOverview = z.infer<
  typeof platformDashboardOverviewSchema
>;

export const platformBillingPlanCatalogItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullish(),
  monthly_price_cents: z.number().int().nonnegative(),
  max_users: z.number().int().positive().nullish(),
  max_documents: z.number().int().positive().nullish(),
  status: z.enum(["active", "draft", "archived"]).default("active"),
  features: z.array(z.string()).default([]),
});
export type PlatformBillingPlanCatalogItem = z.infer<
  typeof platformBillingPlanCatalogItemSchema
>;

export const platformSubscriptionsOverviewSchema = z.object({
  plan_catalog: z.array(platformBillingPlanCatalogItemSchema).default([]),
  total_mrr_cents: z.number().int().nonnegative(),
  total_arr_cents: z.number().int().nonnegative(),
  statuses: z.array(
    z.object({
      status: z.string(),
      tenants: z.number().int().nonnegative(),
      mrr_cents: z.number().int().nonnegative(),
    }),
  ),
  plans: z.array(
    z.object({
      plan: z.string(),
      tenants: z.number().int().nonnegative(),
      mrr_cents: z.number().int().nonnegative(),
    }),
  ),
});
export type PlatformSubscriptionsOverview = z.infer<typeof platformSubscriptionsOverviewSchema>;

export const billingPlanSubscriptionUsageSchema = z.object({
  plan_id: z.string(),
  blocking_subscription_count: z.number().int().nonnegative(),
  can_delete: z.boolean(),
});
export type BillingPlanSubscriptionUsage = z.infer<typeof billingPlanSubscriptionUsageSchema>;

export const billingPlansMutationResponseSchema = z.object({
  plans: z.array(platformBillingPlanCatalogItemSchema),
});
export type BillingPlansMutationResponse = z.infer<typeof billingPlansMutationResponseSchema>;

export const platformOcrOverviewSchema = z.object({
  queue: z.object({
    pending: z.number().int().nonnegative(),
    completed: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
    oldest_pending_at: z.string().nullish(),
  }),
  providers: z.array(
    z.object({
      provider: z.string(),
      total: z.number().int().nonnegative(),
      failed: z.number().int().nonnegative(),
      avg_confidence: z.number().nullish(),
    }),
  ),
  daily_processing: z.array(
    z.object({
      date: z.string(),
      completed: z.number().int().nonnegative(),
      failed: z.number().int().nonnegative(),
    }),
  ),
});

const platformComplianceSeverityCountsSchema = z.object({
  critical: z.coerce.number().int().nonnegative().default(0),
  high: z.coerce.number().int().nonnegative().default(0),
  medium: z.coerce.number().int().nonnegative().default(0),
  low: z.coerce.number().int().nonnegative().default(0),
});

const platformComplianceTrendDaySchema = z.object({
  date: z.string(),
  critical: z.coerce.number().int().nonnegative().default(0),
  high: z.coerce.number().int().nonnegative().default(0),
  medium: z.coerce.number().int().nonnegative().default(0),
  low: z.coerce.number().int().nonnegative().default(0),
});

export const platformComplianceOverviewSchema = z.object({
  otp_sent_last_7_days: z.coerce.number().int().nonnegative().default(0),
  otp_failed_last_7_days: z.coerce.number().int().nonnegative().default(0),
  consent_records_last_7_days: z.coerce.number().int().nonnegative().default(0),
  auth_failures_last_24h: z.coerce.number().int().nonnegative().default(0),
  recent_suspicious_events: z
    .array(
      z.object({
        id: z.preprocess((v) => (v == null ? "" : String(v)), z.string()),
        action: z.string(),
        created_at: z.string().nullish(),
        ip_address: z.string().nullish(),
        organization: z
          .object({
            id: z.preprocess((v) => (v == null ? "" : String(v)), z.string()),
            name: z.string(),
          })
          .nullish(),
      }),
    )
    .default([]),
  open_alert_counts_by_severity: platformComplianceSeverityCountsSchema.optional(),
  severity_trend_days_14: z.array(platformComplianceTrendDaySchema).optional(),
});
export type PlatformComplianceOverview = z.infer<
  typeof platformComplianceOverviewSchema
>;

export const platformComplianceAlertSchema = z.object({
  id: z.preprocess((v) => (v == null ? "" : String(v)), z.string().min(1)),
  severity: z.string(),
  status: z.string(),
  rule_code: z.string().nullish(),
  title: z.string(),
  description: z.string().nullish(),
  resolution_note: z.string().nullish(),
  metadata: z.unknown().nullish(),
  fingerprint: z.string().nullish(),
  resolved_at: z.string().nullish(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
  organization: z
    .object({ id: z.string(), name: z.string() })
    .nullish(),
  assigned_to: z
    .object({
      id: z.string(),
      name: z.string(),
      email: z.string().nullish(),
    })
    .nullish(),
  resolved_by: z
    .object({
      id: z.string(),
      name: z.string(),
      email: z.string().nullish(),
    })
    .nullish(),
});
export type PlatformComplianceAlert = z.infer<
  typeof platformComplianceAlertSchema
>;

export const platformComplianceAlertListSchema = z.object({
  items: z.array(platformComplianceAlertSchema),
  meta: platformMetaSchema,
});

export const platformComplianceConsentRecordSchema = z.object({
  id: z.string().min(1),
  consent_type: z.string(),
  legal_version: z.string().nullish(),
  method: z.string(),
  request_uuid: z.string().nullish(),
  subject_hint: z.string().nullish(),
  ip_address: z.string().nullish(),
  user_agent: z.string().nullish(),
  evidence_sha256: z.string().nullish(),
  metadata: z.unknown().nullish(),
  revoked_at: z.string().nullish(),
  revoke_reason: z.string().nullish(),
  created_at: z.string().nullish(),
  organization: z.object({ id: z.string(), name: z.string() }).nullish(),
});

export const platformComplianceConsentListSchema = z.object({
  items: z.array(platformComplianceConsentRecordSchema),
  meta: platformMetaSchema,
});

export const platformComplianceRetentionPolicySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  region: z.string().nullish(),
  business_type_key: z.string().nullish(),
  doc_category: z.string().nullish(),
  action: z.string(),
  retention_days: z.coerce.number().int().nonnegative(),
  legal_hold: z.coerce.boolean().default(false),
  is_active: z.coerce.boolean().default(true),
  metadata: z.unknown().nullish(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
  organization: z.object({ id: z.string(), name: z.string() }).nullish(),
});

export const platformComplianceRetentionPoliciesSchema = z.object({
  items: z.array(platformComplianceRetentionPolicySchema),
});

export const platformComplianceRetentionJobSchema = z.object({
  id: z.string().min(1),
  status: z.string(),
  dry_run: z.coerce.boolean(),
  scheduled_at: z.string().nullish(),
  executed_at: z.string().nullish(),
  records_matched: z.coerce.number().int().nonnegative(),
  records_processed: z.coerce.number().int().nonnegative(),
  summary: z.string().nullish(),
  created_at: z.string().nullish(),
  policy: z
    .object({
      id: z.string(),
      name: z.string(),
      action: z.string(),
    })
    .nullish(),
});

export const platformComplianceRetentionJobsListSchema = z.object({
  items: z.array(platformComplianceRetentionJobSchema),
  meta: platformMetaSchema,
});

export const platformComplianceSimulateResponseSchema = z.object({
  matched_completed_requests: z.coerce.number().int().nonnegative(),
  note: z.string().optional(),
  retention_days: z.coerce.number().int().nonnegative().optional(),
  cutoff_at: z.string().optional(),
});

export const platformComplianceConsentSyncSchema = z.object({
  inserted: z.coerce.number().int().nonnegative(),
});

export const platformComplianceEnqueueJobSchema = z.object({
  job_id: z.string(),
  records_matched: z.coerce.number().int().nonnegative(),
  dry_run: z.coerce.boolean(),
});

export const platformComplianceAlertNoteSchema = z.object({
  id: z.string(),
  body: z.string(),
  created_at: z.string().nullish(),
  author: z
    .object({
      id: z.string(),
      name: z.string(),
      email: z.string().nullish(),
    })
    .nullable(),
});

export const platformComplianceAlertNotesListSchema = z.object({
  items: z.array(platformComplianceAlertNoteSchema),
});

export const platformSupportOverviewSchema = z.object({
  at_risk_tenants: z.coerce.number().int().nonnegative().default(0),
  overdue_requests: z.coerce.number().int().nonnegative().default(0),
  top_backlog_tenants: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().default("Unknown"),
      overdue: z.coerce.number().int().nonnegative().default(0),
    }),
  ).default([]),
  support_sla_breaches: z.coerce.number().int().nonnegative().default(0),
});
export type PlatformSupportOverview = z.infer<typeof platformSupportOverviewSchema>;

export const platformSupportTicketStatusSchema = z.preprocess(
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
export type PlatformSupportTicketStatus = z.infer<typeof platformSupportTicketStatusSchema>;
export const platformSupportTicketPrioritySchema = z.preprocess(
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
export type PlatformSupportTicketPriority = z.infer<typeof platformSupportTicketPrioritySchema>;

const presignedHeadersSchema = z.preprocess(
  (v) => (Array.isArray(v) && (v as unknown[]).length === 0 ? {} : v),
  z.record(z.string(), z.string()),
);

export const presignedPutResponseSchema = z.object({
  url: z.string().url(),
  method: z.literal("PUT"),
  headers: presignedHeadersSchema,
  expires_at: z.string(),
  storage_path: z.string(),
});
export type PresignedPutResponse = z.infer<typeof presignedPutResponseSchema>;

export const platformSupportTicketAttachmentSchema = z.object({
  storage_path: z.string().min(1),
  filename: z.string().min(1),
  mime_type: z.string().min(1),
  /** Laravel / JSON may serialize counts as strings. */
  size_bytes: z.coerce.number().int().positive(),
});
export type PlatformSupportTicketAttachment = z.infer<typeof platformSupportTicketAttachmentSchema>;

export const platformSupportTicketAttachmentDownloadSchema = z.object({
  url: z.string().url(),
  method: z.literal("GET"),
  expires_at: z.string(),
  storage_path: z.string(),
});
export type PlatformSupportTicketAttachmentDownload = z.infer<
  typeof platformSupportTicketAttachmentDownloadSchema
>;

export const platformSupportTicketSchema = z.object({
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
  attachments: z.array(platformSupportTicketAttachmentSchema).optional().default([]),
  has_unread_messages: z.coerce.boolean().default(false),
  unread_messages_count: z.coerce.number().int().nonnegative().default(0),
  status: platformSupportTicketStatusSchema,
  priority: platformSupportTicketPrioritySchema,
  is_escalated: z.coerce.boolean(),
  resolution_note: z.string().nullable(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
});
export type PlatformSupportTicket = z.infer<typeof platformSupportTicketSchema>;

export const platformSupportTicketListSchema = z.object({
  items: z.array(platformSupportTicketSchema),
  meta: z.object({
    current_page: z.coerce.number().int().min(1),
    /** Align with org list pagination (edge-case empty sets). */
    last_page: z.coerce.number().int().min(0),
    total: z.coerce.number().int().min(0),
    per_page: z.coerce.number().int().min(1),
    status_counts: z
      .record(z.string(), z.coerce.number().int().nonnegative())
      .optional(),
  }),
});
export type PlatformSupportTicketList = z.infer<typeof platformSupportTicketListSchema>;

export const platformSupportTicketMessageSchema = z.object({
  id: z.string().min(1),
  body: z.string(),
  attachments: z.array(platformSupportTicketAttachmentSchema).optional().default([]),
  author: z
    .object({
      id: z.string().min(1),
      name: z.string(),
      email: z.string(),
      is_platform: z.boolean(),
    })
    .nullable(),
  created_at: z.string().nullable(),
  updated_at: z.string().nullable(),
});
export type PlatformSupportTicketMessage = z.infer<typeof platformSupportTicketMessageSchema>;

export const platformSupportTicketMessageCreateSchema = z
  .object({
    body: z.string().max(5000).optional().default(""),
    attachments: z.array(platformSupportTicketAttachmentSchema).max(10).optional(),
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
export type PlatformSupportTicketMessageCreateInput = z.infer<
  typeof platformSupportTicketMessageCreateSchema
>;

export const platformSupportTicketMessageListSchema = z.object({
  items: z.array(platformSupportTicketMessageSchema),
});

export const platformGrowthOverviewSchema = z.object({
  adoption: z.object({
    tenants_with_vertical_percent: z.number(),
    tenants_with_seat_limits_percent: z.number(),
  }),
  vertical_profitability: z.array(
    z.object({
      vertical: z.string(),
      tenants: z.number().int().nonnegative(),
      mrr_cents: z.number().int().nonnegative(),
      requests_count: z.number().int().nonnegative(),
    }),
  ),
  churn_risk_tenants: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      subscription_status: z.string(),
      health_score: z.number().int().nullish(),
      trial_ends_at: z.string().nullish(),
    }),
  ),
  filter: z
    .object({
      vertical_keys: z.array(z.string()),
      vertical_registry_empty: z.boolean(),
      vertical_selection_empty: z.boolean(),
    })
    .optional(),
});

export const platformConfigSchema = z.object({
  module_toggles: z.preprocess(
    (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}),
    z.record(z.string(), z.coerce.boolean()).default({}),
  ),
  feature_flags: z.preprocess(
    (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}),
    z.record(z.string(), z.coerce.boolean()).default({}),
  ),
  workflow_defaults: z.preprocess(
    (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}),
    z.object({
      default_due_days: z.coerce.number().int().optional(),
      auto_reminder_days: z.coerce.number().int().optional(),
      escalation_days: z.coerce.number().int().optional(),
    }),
  ),
  sms_defaults: z.preprocess(
    (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}),
    z
      .object({
        provider: z.string().nullish(),
        from_number: z.string().nullish(),
      })
      .passthrough(),
  ),
  retention_defaults: z.preprocess(
    (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}),
    z
      .object({
        default_profile: z.string().nullish(),
      })
      .passthrough(),
  ),
  stripe_integration: z.preprocess(
    (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}),
    z.object({
      publishable_key: z.string().nullish(),
      secret_key: z.string().nullish(),
      webhook_signing_secret: z.string().nullish(),
      default_currency: z.string().default("AUD"),
      default_price_id: z.string().nullish(),
      is_active: z.coerce.boolean().default(false),
    }),
  ),
  billing_plans: z.preprocess(
    (value) => (Array.isArray(value) ? value : []),
    z
      .array(
        z.object({
          id: z.coerce.string(),
          name: z.coerce.string(),
          description: z.string().nullish(),
          monthly_price_cents: z.coerce.number().int().nonnegative(),
          max_users: z.coerce.number().int().positive().nullish(),
          max_documents: z.coerce.number().int().positive().nullish(),
          status: z.preprocess(
            (value) => {
              if (value === "active" || value === "draft" || value === "archived") return value;
              return "active";
            },
            z.enum(["active", "draft", "archived"]),
          ),
          features: z.array(z.string()).default([]),
        }),
      )
      .default([]),
  ),
  coupon_codes: z.preprocess(
    (value) => (Array.isArray(value) ? value : []),
    z
      .array(
        z.object({
          id: z.coerce.string(),
          code: z.coerce.string(),
          discount_type: z.preprocess(
            (value) => (value === "percentage" ? "percentage" : "flat"),
            z.enum(["flat", "percentage"]),
          ),
          discount_value: z.coerce.number().positive(),
          expires_at: z.string().nullish(),
          usage_limit: z.coerce.number().int().positive().nullish(),
          per_user_limit: z.coerce.number().int().positive().nullish(),
          scope_type: z.preprocess(
            (value) => {
              if (value === "business_type" || value === "business") return value;
              return "all";
            },
            z.enum(["all", "business_type", "business"]),
          ),
          scope_value: z.string().nullish(),
          status: z.preprocess(
            (value) => (value === "inactive" ? "inactive" : "active"),
            z.enum(["active", "inactive"]),
          ),
          usage_count: z.coerce.number().int().nonnegative().default(0),
          created_at: z.string().nullish(),
          updated_at: z.string().nullish(),
        }),
      )
      .default([]),
  ),
});
export type PlatformConfig = z.infer<typeof platformConfigSchema>;
