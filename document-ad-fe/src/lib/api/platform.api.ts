import "server-only";

import { apiFetch, UPSTREAM_UPLOAD_TIMEOUT_MS } from "./client";
import {
  platformAuditLogListDataSchema,
  platformComplianceAlertListSchema,
  platformComplianceAlertNotesListSchema,
  platformComplianceAlertNoteSchema,
  platformComplianceAlertSchema,
  platformComplianceConsentListSchema,
  platformComplianceConsentRecordSchema,
  platformComplianceConsentSyncSchema,
  platformComplianceEnqueueJobSchema,
  platformComplianceOverviewSchema,
  platformComplianceRetentionJobsListSchema,
  platformComplianceRetentionPoliciesSchema,
  platformComplianceRetentionPolicySchema,
  platformComplianceSimulateResponseSchema,
  platformConfigSchema,
  platformDashboardOverviewSchema,
  platformBlueprintCategoryListDataSchema,
  platformBlueprintDocumentListDataSchema,
  platformDeletedDataSchema,
  platformGrowthOverviewSchema,
  platformIndustryListDataSchema,
  platformIndustryTenantUsageSchema,
  platformOcrOverviewSchema,
  platformOperatorListDataSchema,
  platformOperatorUserSchema,
  platformOrganizationDocumentsSchema,
  platformOrganizationUsersSchema,
  platformOrgListDataSchema,
  platformOrganizationSchema,
  billingPlanSubscriptionUsageSchema,
  billingPlansMutationResponseSchema,
  platformSubscriptionsOverviewSchema,
  platformSupportTicketAttachmentDownloadSchema,
  platformSupportTicketAttachmentSchema,
  platformSupportTicketListSchema,
  platformSupportTicketMessageCreateSchema,
  platformSupportTicketMessageListSchema,
  platformSupportTicketMessageSchema,
  platformSupportTicketSchema,
  platformSupportOverviewSchema,
  platformTemplatePackListDataSchema,
  presignedPutResponseSchema,
  type PlatformSupportTicketMessageCreateInput,
} from "./schemas/platform";

export const platformApi = {
  dashboardOverview(
    bearerToken: string,
    options?: {
      range?: "7d" | "30d" | "90d" | "365d";
      /** Registry keys; omit or empty to let the API use all registered verticals. */
      verticalKeys?: string[];
    },
  ) {
    const vertical =
      options?.verticalKeys && options.verticalKeys.length > 0
        ? options.verticalKeys.join(",")
        : undefined;
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/dashboard/overview",
      bearerToken,
      searchParams: {
        range: options?.range,
        vertical,
      },
      schema: platformDashboardOverviewSchema,
    });
  },

  subscriptionsOverview(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/subscriptions/overview",
      bearerToken,
      schema: platformSubscriptionsOverviewSchema,
    });
  },

  billingPlanSubscriptionUsage(bearerToken: string, planId: string) {
    const encoded = encodeURIComponent(planId);
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/subscription-plans/${encoded}/subscription-usage`,
      bearerToken,
      schema: billingPlanSubscriptionUsageSchema,
    });
  },

  deleteBillingPlan(bearerToken: string, planId: string) {
    const encoded = encodeURIComponent(planId);
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/platform/subscription-plans/${encoded}`,
      bearerToken,
      schema: billingPlansMutationResponseSchema,
    });
  },

  archiveBillingPlan(bearerToken: string, planId: string) {
    const encoded = encodeURIComponent(planId);
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/subscription-plans/${encoded}/archive`,
      bearerToken,
      schema: billingPlansMutationResponseSchema,
    });
  },

  ocrOverview(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/ocr/overview",
      bearerToken,
      schema: platformOcrOverviewSchema,
    });
  },

  complianceOverview(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/compliance/overview",
      bearerToken,
      schema: platformComplianceOverviewSchema,
    });
  },

  listComplianceAlerts(
    bearerToken: string,
    options?: {
      page?: number;
      perPage?: number;
      severity?: string;
      status?: string;
      q?: string;
      organization?: string;
    },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/compliance/alerts",
      bearerToken,
      searchParams: {
        page: options?.page ?? 1,
        per_page: options?.perPage ?? 50,
        severity: options?.severity?.trim() || undefined,
        status: options?.status?.trim() || undefined,
        q: options?.q?.trim() || undefined,
        organization: options?.organization?.trim() || undefined,
      },
      schema: platformComplianceAlertListSchema,
    });
  },

  createComplianceAlert(
    bearerToken: string,
    body: {
      title: string;
      description?: string;
      severity: string;
      organization_uuid?: string | null;
    },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/platform/compliance/alerts",
      bearerToken,
      body,
      schema: platformComplianceAlertSchema,
    });
  },

  updateComplianceAlert(
    bearerToken: string,
    alertUuid: string,
    body: {
      status?: string;
      severity?: string;
      assigned_platform_user_uuid?: string | null;
      resolution_note?: string | null;
    },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/compliance/alerts/${alertUuid}`,
      bearerToken,
      body,
      schema: platformComplianceAlertSchema,
    });
  },

  listComplianceAlertNotes(bearerToken: string, alertUuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/compliance/alerts/${alertUuid}/notes`,
      bearerToken,
      schema: platformComplianceAlertNotesListSchema,
    });
  },

  createComplianceAlertNote(
    bearerToken: string,
    alertUuid: string,
    body: { body: string },
  ) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/compliance/alerts/${alertUuid}/notes`,
      bearerToken,
      body,
      schema: platformComplianceAlertNoteSchema,
    });
  },

  listComplianceOtpLogs(
    bearerToken: string,
    options?: {
      page?: number;
      perPage?: number;
      result?: "failed" | "success";
      organization?: string;
      dateFrom?: string;
      dateTo?: string;
    },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/compliance/otp-logs",
      bearerToken,
      searchParams: {
        page: options?.page ?? 1,
        per_page: options?.perPage ?? 50,
        result: options?.result,
        organization: options?.organization?.trim() || undefined,
        date_from: options?.dateFrom || undefined,
        date_to: options?.dateTo || undefined,
      },
      schema: platformAuditLogListDataSchema,
    });
  },

  listComplianceConsentRecords(
    bearerToken: string,
    options?: {
      page?: number;
      perPage?: number;
      status?: "active" | "revoked";
      organization?: string;
    },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/compliance/consent-records",
      bearerToken,
      searchParams: {
        page: options?.page ?? 1,
        per_page: options?.perPage ?? 50,
        status: options?.status,
        organization: options?.organization?.trim() || undefined,
      },
      schema: platformComplianceConsentListSchema,
    });
  },

  syncComplianceConsentFromAudit(bearerToken: string) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/platform/compliance/consent-records/sync-from-audit",
      bearerToken,
      schema: platformComplianceConsentSyncSchema,
    });
  },

  revokeComplianceConsent(
    bearerToken: string,
    recordUuid: string,
    body?: { reason?: string | null },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/compliance/consent-records/${recordUuid}/revoke`,
      bearerToken,
      body: body ?? {},
      schema: platformComplianceConsentRecordSchema,
    });
  },

  listComplianceAccessHistory(
    bearerToken: string,
    options?: {
      page?: number;
      perPage?: number;
      action?: string;
      actor?: string;
      severity?: "info" | "warning" | "critical";
      organization?: string;
      dateFrom?: string;
      dateTo?: string;
    },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/compliance/access-history",
      bearerToken,
      searchParams: {
        page: options?.page ?? 1,
        per_page: options?.perPage ?? 50,
        action: options?.action?.trim() || undefined,
        actor: options?.actor?.trim() || undefined,
        severity: options?.severity,
        organization: options?.organization?.trim() || undefined,
        date_from: options?.dateFrom || undefined,
        date_to: options?.dateTo || undefined,
      },
      schema: platformAuditLogListDataSchema,
    });
  },

  listComplianceRetentionPolicies(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/compliance/retention/policies",
      bearerToken,
      schema: platformComplianceRetentionPoliciesSchema,
    });
  },

  createComplianceRetentionPolicy(
    bearerToken: string,
    body: {
      name: string;
      organization_uuid?: string | null;
      region?: string | null;
      business_type_key?: string | null;
      doc_category?: string | null;
      action: string;
      retention_days: number;
      legal_hold?: boolean;
      is_active?: boolean;
    },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/platform/compliance/retention/policies",
      bearerToken,
      body,
      schema: platformComplianceRetentionPolicySchema,
    });
  },

  updateComplianceRetentionPolicy(
    bearerToken: string,
    policyUuid: string,
    body: {
      name?: string;
      region?: string | null;
      business_type_key?: string | null;
      doc_category?: string | null;
      action?: string;
      retention_days?: number;
      legal_hold?: boolean;
      is_active?: boolean;
    },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/compliance/retention/policies/${policyUuid}`,
      bearerToken,
      body,
      schema: platformComplianceRetentionPolicySchema,
    });
  },

  deleteComplianceRetentionPolicy(bearerToken: string, policyUuid: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/platform/compliance/retention/policies/${policyUuid}`,
      bearerToken,
      schema: platformDeletedDataSchema,
    });
  },

  simulateComplianceRetentionPolicy(bearerToken: string, policyUuid: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/compliance/retention/policies/${policyUuid}/simulate`,
      bearerToken,
      schema: platformComplianceSimulateResponseSchema,
    });
  },

  enqueueComplianceRetentionJob(
    bearerToken: string,
    policyUuid: string,
    body?: { dry_run?: boolean },
  ) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/compliance/retention/policies/${policyUuid}/jobs`,
      bearerToken,
      body: body ?? {},
      schema: platformComplianceEnqueueJobSchema,
    });
  },

  listComplianceRetentionJobs(
    bearerToken: string,
    options?: { page?: number; perPage?: number },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/compliance/retention/jobs",
      bearerToken,
      searchParams: {
        page: options?.page ?? 1,
        per_page: options?.perPage ?? 50,
      },
      schema: platformComplianceRetentionJobsListSchema,
    });
  },

  supportOverview(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/support/overview",
      bearerToken,
      schema: platformSupportOverviewSchema,
    });
  },

  listSupportTickets(
    bearerToken: string,
    options?: {
      page?: number;
      perPage?: number;
      status?: string;
      q?: string;
      escalated?: boolean;
    },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/support/tickets",
      bearerToken,
      searchParams: {
        page: options?.page ?? 1,
        per_page: options?.perPage ?? 100,
        status: options?.status?.trim() || undefined,
        q: options?.q?.trim() || undefined,
        escalated: options?.escalated ? "1" : undefined,
      },
      schema: platformSupportTicketListSchema,
    });
  },

  updateSupportTicket(
    bearerToken: string,
    ticketId: string,
    body: {
      status: "not_started" | "deferred" | "in_progress" | "completed" | "cancelled";
      resolution_note?: string;
      assigned_to_uuid?: string | null;
    },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/support/tickets/${ticketId}`,
      bearerToken,
      body,
      schema: platformSupportTicketSchema,
    });
  },

  listSupportTicketMessages(bearerToken: string, ticketId: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/support/tickets/${ticketId}/messages`,
      bearerToken,
      schema: platformSupportTicketMessageListSchema,
    });
  },

  createSupportTicketMessage(
    bearerToken: string,
    ticketId: string,
    body: PlatformSupportTicketMessageCreateInput,
  ) {
    const parsed = platformSupportTicketMessageCreateSchema.parse(body);
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/support/tickets/${ticketId}/messages`,
      bearerToken,
      body: parsed,
      schema: platformSupportTicketMessageSchema,
    });
  },

  issuePlatformSupportTicketAttachmentUploadUrl(
    bearerToken: string,
    ticketId: string,
    input: { filename: string; content_type: string; size_bytes: number },
  ) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/support/tickets/${ticketId}/attachments/upload-url`,
      bearerToken,
      body: input,
      schema: presignedPutResponseSchema,
    });
  },

  uploadPlatformSupportTicketAttachment(bearerToken: string, ticketId: string, formData: FormData) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/support/tickets/${ticketId}/attachments/upload`,
      bearerToken,
      body: formData,
      schema: platformSupportTicketAttachmentSchema,
      timeoutMs: UPSTREAM_UPLOAD_TIMEOUT_MS,
    });
  },

  platformSupportTicketAttachmentDownloadUrl(
    bearerToken: string,
    ticketId: string,
    storagePath: string,
  ) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/support/tickets/${ticketId}/attachments/download-url`,
      bearerToken,
      searchParams: { storage_path: storagePath },
      schema: platformSupportTicketAttachmentDownloadSchema,
    });
  },

  growthOverview(
    bearerToken: string,
    options?: { verticalKeys?: string[] },
  ) {
    const vertical =
      options?.verticalKeys && options.verticalKeys.length > 0
        ? options.verticalKeys.join(",")
        : undefined;
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/growth/overview",
      bearerToken,
      searchParams: vertical ? { vertical } : undefined,
      schema: platformGrowthOverviewSchema,
    });
  },

  configOverview(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/config",
      bearerToken,
      schema: platformConfigSchema,
    });
  },

  listDocumentBlueprintIndustries(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/document-blueprints/industries",
      bearerToken,
      schema: platformIndustryListDataSchema,
    });
  },

  createDocumentBlueprintIndustry(
    bearerToken: string,
    body: { label: string; key?: string },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/platform/document-blueprints/industries",
      bearerToken,
      body,
      schema: platformIndustryListDataSchema.shape.items.element,
    });
  },

  documentBlueprintIndustryTenantUsage(bearerToken: string, industryKey: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/document-blueprints/industries/${encodeURIComponent(industryKey)}/tenant-usage`,
      bearerToken,
      schema: platformIndustryTenantUsageSchema,
    });
  },

  archiveDocumentBlueprintIndustry(bearerToken: string, industryKey: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/document-blueprints/industries/${encodeURIComponent(industryKey)}/archive`,
      bearerToken,
      schema: platformIndustryListDataSchema.shape.items.element,
    });
  },

  updateDocumentBlueprintIndustry(
    bearerToken: string,
    industryKey: string,
    body: { label?: string; status?: "active" | "archived" },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/document-blueprints/industries/${encodeURIComponent(industryKey)}`,
      bearerToken,
      body,
      schema: platformIndustryListDataSchema.shape.items.element,
    });
  },

  deleteDocumentBlueprintIndustry(bearerToken: string, industryKey: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/platform/document-blueprints/industries/${encodeURIComponent(industryKey)}`,
      bearerToken,
      schema: platformDeletedDataSchema,
    });
  },

  listDocumentBlueprintTemplates(bearerToken: string, industry?: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/document-blueprints/templates",
      bearerToken,
      searchParams: {
        industry: industry?.trim() || undefined,
      },
      schema: platformTemplatePackListDataSchema,
    });
  },

  listDocumentBlueprintCategories(bearerToken: string, industry?: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/document-blueprints/categories",
      bearerToken,
      searchParams: {
        industry: industry?.trim() || undefined,
      },
      schema: platformBlueprintCategoryListDataSchema,
    });
  },

  createDocumentBlueprintCategory(
    bearerToken: string,
    body: {
      industry: string;
      name: string;
      position?: number;
      status?: "active" | "inactive";
      published_to_all_businesses?: boolean;
    },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/platform/document-blueprints/categories",
      bearerToken,
      body,
      schema: platformBlueprintCategoryListDataSchema.shape.items.element,
    });
  },

  /** `business` — platform industry UUID or registry key. */
  listDocumentBlueprintCategoriesForBusiness(
    bearerToken: string,
    businessUuidOrKey: string,
  ) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/document-blueprints/businesses/${encodeURIComponent(businessUuidOrKey)}/categories`,
      bearerToken,
      schema: platformBlueprintCategoryListDataSchema,
    });
  },

  createDocumentBlueprintCategoryForBusiness(
    bearerToken: string,
    businessUuidOrKey: string,
    body: { name: string; position?: number; status?: "active" | "inactive" },
  ) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/document-blueprints/businesses/${encodeURIComponent(businessUuidOrKey)}/categories`,
      bearerToken,
      body,
      schema: platformBlueprintCategoryListDataSchema.shape.items.element,
    });
  },

  updateDocumentBlueprintCategory(
    bearerToken: string,
    categoryId: string,
    body: {
      name?: string;
      position?: number;
      status?: "active" | "inactive";
      published_to_all_businesses?: boolean;
      visible_to_tenants?: boolean;
    },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/document-blueprints/categories/${categoryId}`,
      bearerToken,
      body,
      schema: platformBlueprintCategoryListDataSchema.shape.items.element,
    });
  },

  deleteDocumentBlueprintCategory(bearerToken: string, categoryId: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/platform/document-blueprints/categories/${categoryId}`,
      bearerToken,
      schema: platformDeletedDataSchema,
    });
  },

  listDocumentBlueprintDocuments(bearerToken: string, industry?: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/document-blueprints/documents",
      bearerToken,
      searchParams: {
        industry: industry?.trim() || undefined,
      },
      schema: platformBlueprintDocumentListDataSchema,
    });
  },

  createDocumentBlueprintDocument(
    bearerToken: string,
    body: {
      industry: string;
      name: string;
      category?: string;
      default_description?: string;
      accepted_formats?: string[];
      max_size_mb?: number;
      position?: number;
      published_to_all_businesses?: boolean;
    },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/platform/document-blueprints/documents",
      bearerToken,
      body,
      schema: platformBlueprintDocumentListDataSchema.shape.items.element,
    });
  },

  updateDocumentBlueprintDocument(
    bearerToken: string,
    documentId: string,
    body: {
      name?: string;
      category?: string;
      default_description?: string;
      position?: number;
      status?: "active" | "inactive";
      published_to_all_businesses?: boolean;
    },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/document-blueprints/documents/${documentId}`,
      bearerToken,
      body,
      schema: platformBlueprintDocumentListDataSchema.shape.items.element,
    });
  },

  deleteDocumentBlueprintDocument(bearerToken: string, documentId: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/platform/document-blueprints/documents/${documentId}`,
      bearerToken,
      schema: platformDeletedDataSchema,
    });
  },

  createDocumentBlueprintTemplate(
    bearerToken: string,
    body: { industry: string; name: string; description?: string },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/platform/document-blueprints/templates",
      bearerToken,
      body,
      schema: platformTemplatePackListDataSchema.shape.items.element,
    });
  },

  updateDocumentBlueprintTemplate(
    bearerToken: string,
    templateId: string,
    body: { name?: string; description?: string | null },
  ) {
    const encoded = encodeURIComponent(templateId);
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/document-blueprints/templates/${encoded}`,
      bearerToken,
      body,
      schema: platformTemplatePackListDataSchema.shape.items.element,
    });
  },

  deleteDocumentBlueprintTemplate(bearerToken: string, templateId: string) {
    const encoded = encodeURIComponent(templateId);
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/platform/document-blueprints/templates/${encoded}`,
      bearerToken,
      schema: platformDeletedDataSchema,
    });
  },

  createDocumentBlueprintTemplateDocument(
    bearerToken: string,
    templateId: string,
    body: {
      name: string;
      category?: string;
      description?: string;
      is_required?: boolean;
      position?: number;
    },
  ) {
    const encoded = encodeURIComponent(templateId);
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/document-blueprints/templates/${encoded}/documents`,
      bearerToken,
      body,
      schema: platformTemplatePackListDataSchema.shape.items.element,
    });
  },

  updateDocumentBlueprintTemplateDocument(
    bearerToken: string,
    templateId: string,
    documentId: string,
    body: {
      name?: string;
      category?: string | null;
      description?: string | null;
      is_required?: boolean;
      position?: number;
    },
  ) {
    const te = encodeURIComponent(templateId);
    const de = encodeURIComponent(documentId);
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/document-blueprints/templates/${te}/documents/${de}`,
      bearerToken,
      body,
      schema: platformTemplatePackListDataSchema.shape.items.element,
    });
  },

  deleteDocumentBlueprintTemplateDocument(
    bearerToken: string,
    templateId: string,
    documentId: string,
  ) {
    const te = encodeURIComponent(templateId);
    const de = encodeURIComponent(documentId);
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/platform/document-blueprints/templates/${te}/documents/${de}`,
      bearerToken,
      schema: platformTemplatePackListDataSchema.shape.items.element,
    });
  },

  cloneDocumentBlueprintTemplate(
    bearerToken: string,
    templateId: string,
    body: { target_industry: string },
  ) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/document-blueprints/templates/${templateId}/clone`,
      bearerToken,
      body,
      schema: platformTemplatePackListDataSchema.shape.items.element,
    });
  },

  publishDocumentBlueprintTemplate(bearerToken: string, templateId: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/document-blueprints/templates/${templateId}/publish`,
      bearerToken,
      schema: platformTemplatePackListDataSchema.shape.items.element,
    });
  },

  updateConfig(
    bearerToken: string,
    body: {
      module_toggles?: Record<string, boolean>;
      feature_flags?: Record<string, boolean>;
      workflow_defaults?: {
        default_due_days?: number;
        auto_reminder_days?: number;
        escalation_days?: number;
      };
      sms_defaults?: {
        provider?: string;
        from_number?: string;
      };
      retention_defaults?: {
        default_profile?: string;
      };
      stripe_integration?: {
        publishable_key?: string | null;
        secret_key?: string | null;
        webhook_signing_secret?: string | null;
        default_currency?: string;
        default_price_id?: string | null;
        is_active?: boolean;
      };
      billing_plans?: Array<{
        id: string;
        name: string;
        description?: string | null;
        monthly_price_cents: number;
        max_users?: number | null;
        max_documents?: number | null;
        status?: "active" | "draft" | "archived";
        features?: string[];
      }>;
      coupon_codes?: Array<{
        id: string;
        code: string;
        discount_type: "flat" | "percentage";
        discount_value: number;
        expires_at?: string | null;
        usage_limit?: number | null;
        per_user_limit?: number | null;
        scope_type: "all" | "business_type" | "business";
        scope_value?: string | null;
        status: "active" | "inactive";
        usage_count?: number;
        created_at?: string | null;
        updated_at?: string | null;
      }>;
    },
  ) {
    return apiFetch({
      method: "PATCH",
      path: "/api/v1/platform/config",
      bearerToken,
      body,
      schema: platformConfigSchema,
    });
  },

  updateConfigRaw(
    bearerToken: string,
    body: {
      module_toggles?: Record<string, boolean>;
      feature_flags?: Record<string, boolean>;
      workflow_defaults?: Record<string, unknown>;
      sms_defaults?: Record<string, unknown>;
      retention_defaults?: Record<string, unknown>;
      stripe_integration?: Record<string, unknown>;
      billing_plans?: Array<Record<string, unknown>>;
      coupon_codes?: Array<Record<string, unknown>>;
    },
  ) {
    return apiFetch({
      method: "PATCH",
      path: "/api/v1/platform/config",
      bearerToken,
      body,
    });
  },

  list(
    bearerToken: string,
    options?: {
      perPage?: number;
      page?: number;
      q?: string;
      subscriptionStatus?: string;
      businessType?: string;
      healthMin?: number;
    },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/organizations",
      bearerToken,
      searchParams: {
        per_page: options?.perPage ?? 50,
        page: options?.page ?? 1,
        q: options?.q?.trim() || undefined,
        subscription_status: options?.subscriptionStatus?.trim() || undefined,
        business_type: options?.businessType?.trim() || undefined,
        health_min:
          typeof options?.healthMin === "number"
            ? options.healthMin
            : undefined,
      },
      schema: platformOrgListDataSchema,
    });
  },

  get(bearerToken: string, organizationUuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/organizations/${organizationUuid}`,
      bearerToken,
      schema: platformOrganizationSchema,
    });
  },

  getOrganizationUsers(bearerToken: string, organizationUuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/organizations/${organizationUuid}/users`,
      bearerToken,
      schema: platformOrganizationUsersSchema,
    });
  },

  getOrganizationDocuments(bearerToken: string, organizationUuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/organizations/${organizationUuid}/documents`,
      bearerToken,
      schema: platformOrganizationDocumentsSchema,
    });
  },

  createOrganization(
    bearerToken: string,
    body: {
      name: string;
      slug?: string;
      timezone: string;
      retention_profile?: string;
      business_category_uuid: string;
      subscription_status?: string;
      subscription_plan?: string;
      plan_monthly_price_cents?: number;
      billing_cycle?: string;
      trial_ends_at?: string;
      subscribed_at?: string;
      subscription_canceled_at?: string;
      team_member_limit?: number;
      health_score?: number;
      billing_email?: string;
      primary_admin_name: string;
      primary_admin_email: string;
      primary_admin_password?: string;
      primary_admin_password_confirmation?: string;
    },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/platform/organizations",
      bearerToken,
      body,
      schema: platformOrganizationSchema,
    });
  },

  updateOrganization(
    bearerToken: string,
    organizationUuid: string,
    body: {
      name?: string;
      slug?: string;
      timezone?: string;
      retention_profile?: string;
      business_category_uuid?: string;
      business_type?: string;
      subscription_status?: string;
      subscription_plan?: string;
      plan_monthly_price_cents?: number;
      billing_cycle?: string;
      trial_ends_at?: string;
      subscribed_at?: string;
      subscription_canceled_at?: string;
      team_member_limit?: number;
      health_score?: number;
    },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/organizations/${organizationUuid}`,
      bearerToken,
      body,
      schema: platformOrganizationSchema,
    });
  },

  deleteOrganization(bearerToken: string, organizationUuid: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/platform/organizations/${organizationUuid}`,
      bearerToken,
      schema: platformDeletedDataSchema,
    });
  },

  suspendOrganization(bearerToken: string, organizationUuid: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/organizations/${organizationUuid}/suspend`,
      bearerToken,
      schema: platformOrganizationSchema,
    });
  },

  reactivateOrganization(bearerToken: string, organizationUuid: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/platform/organizations/${organizationUuid}/reactivate`,
      bearerToken,
      schema: platformOrganizationSchema,
    });
  },

  listAuditLogs(
    bearerToken: string,
    options?: {
      perPage?: number;
      page?: number;
      action?: string;
      actor?: string;
      severity?: "info" | "warning" | "critical";
      dateFrom?: string;
      dateTo?: string;
      organization?: string;
    },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/audit-logs",
      bearerToken,
      searchParams: {
        per_page: options?.perPage ?? 50,
        page: options?.page ?? 1,
        action: options?.action?.trim() || undefined,
        actor: options?.actor?.trim() || undefined,
        severity: options?.severity || undefined,
        date_from: options?.dateFrom || undefined,
        date_to: options?.dateTo || undefined,
        organization: options?.organization?.trim() || undefined,
      },
      schema: platformAuditLogListDataSchema,
    });
  },

  listOperatorUsers(
    bearerToken: string,
    options?: { perPage?: number; page?: number; q?: string },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/operator-users",
      bearerToken,
      searchParams: {
        per_page: options?.perPage ?? 50,
        page: options?.page ?? 1,
        q: options?.q?.trim() || undefined,
      },
      schema: platformOperatorListDataSchema,
    });
  },

  getOperatorUser(bearerToken: string, userUuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/platform/operator-users/${userUuid}`,
      bearerToken,
      schema: platformOperatorUserSchema,
    });
  },

  createOperatorUser(
    bearerToken: string,
    body: {
      name: string;
      email: string;
      password: string;
      password_confirmation: string;
      role: string;
    },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/platform/operator-users",
      bearerToken,
      body,
      schema: platformOperatorUserSchema,
    });
  },

  updateOperatorUser(
    bearerToken: string,
    userUuid: string,
    body: {
      name?: string;
      email?: string;
      password?: string;
      password_confirmation?: string;
      role?: string;
    },
  ) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/platform/operator-users/${userUuid}`,
      bearerToken,
      body,
      schema: platformOperatorUserSchema,
    });
  },

  deleteOperatorUser(bearerToken: string, userUuid: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/platform/operator-users/${userUuid}`,
      bearerToken,
      schema: platformDeletedDataSchema,
    });
  },
};
