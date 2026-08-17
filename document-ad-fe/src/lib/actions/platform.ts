"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { platformApi } from "@/lib/api/platform.api";
import { ApiError } from "@/lib/api/errors";
import { getSession } from "@/lib/auth/session";
import { actionInitial, type ActionState } from "@/lib/actions/platform-action-state";
import { AppPermission, userHasPermission } from "@/lib/permissions";

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

function optional(
  formData: FormData,
  name: string,
): string | undefined {
  const v = field(formData, name);
  return v.length > 0 ? v : undefined;
}

function optionalInt(
  formData: FormData,
  name: string,
): number | undefined {
  const raw = field(formData, name);
  if (!raw) return undefined;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) ? value : undefined;
}

/** Preserves tab + business scope after templates control panel mutations. */
function templatesControlPanelBasePath(formData: FormData): string {
  const tab = optional(formData, "redirect_tab") ?? "category";
  const business = optional(formData, "redirect_business") ?? "";
  return `/templates?tab=${encodeURIComponent(tab)}&business=${encodeURIComponent(business)}`;
}

export async function createOrganizationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) {
    return { error: "Not signed in." };
  }
  const name = field(formData, "name");
  const timezone = field(formData, "timezone");
  const businessCategoryUuid = field(formData, "business_category_uuid");
  if (!name || !timezone) {
    return { error: "Name and timezone are required." };
  }
  if (!businessCategoryUuid) {
    return { error: "Select a business type." };
  }
  const slug = optional(formData, "slug");
  const retention = optional(formData, "retention_profile");
  const subscriptionStatus = optional(formData, "subscription_status");
  const subscriptionPlan = optional(formData, "subscription_plan");
  const billingCycle = optional(formData, "billing_cycle");
  const teamMemberLimit = optionalInt(formData, "team_member_limit");
  const healthScore = optionalInt(formData, "health_score");
  const monthlyCents = optionalInt(formData, "plan_monthly_price_cents");
  const trialEndsAt = optional(formData, "trial_ends_at");
  const subscribedAt = optional(formData, "subscribed_at");
  const canceledAt = optional(formData, "subscription_canceled_at");
  const primaryAdminName = field(formData, "primary_admin_name");
  const primaryAdminEmail = field(formData, "primary_admin_email");
  const primaryAdminPassword = optional(formData, "primary_admin_password");
  const primaryAdminPasswordConfirmation = optional(
    formData,
    "primary_admin_password_confirmation",
  );
  const billingEmail = optional(formData, "billing_email");
  if (!primaryAdminName || !primaryAdminEmail) {
    return { error: "Primary admin name and email are required." };
  }
  let created;
  try {
    created = await platformApi.createOrganization(session.token, {
      name,
      timezone,
      ...(slug ? { slug } : {}),
      ...(retention ? { retention_profile: retention } : {}),
      business_category_uuid: businessCategoryUuid,
      ...(subscriptionStatus ? { subscription_status: subscriptionStatus } : {}),
      ...(subscriptionPlan ? { subscription_plan: subscriptionPlan } : {}),
      ...(typeof monthlyCents === "number"
        ? { plan_monthly_price_cents: monthlyCents }
        : {}),
      ...(billingCycle ? { billing_cycle: billingCycle } : {}),
      ...(trialEndsAt ? { trial_ends_at: trialEndsAt } : {}),
      ...(subscribedAt ? { subscribed_at: subscribedAt } : {}),
      ...(canceledAt ? { subscription_canceled_at: canceledAt } : {}),
      ...(typeof teamMemberLimit === "number"
        ? { team_member_limit: teamMemberLimit }
        : {}),
      ...(typeof healthScore === "number" ? { health_score: healthScore } : {}),
      ...(billingEmail ? { billing_email: billingEmail } : {}),
      primary_admin_name: primaryAdminName,
      primary_admin_email: primaryAdminEmail,
      ...(primaryAdminPassword
        ? {
            primary_admin_password: primaryAdminPassword,
            primary_admin_password_confirmation:
              primaryAdminPasswordConfirmation ?? "",
          }
        : {}),
    });
  } catch (e) {
    if (e instanceof ApiError) {
      return { error: e.message };
    }
    throw e;
  }
  revalidatePath("/organizations");
  revalidatePath("/");
  redirect(`/organizations/${created.id}`);
}

export async function updateOrganizationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) {
    return { error: "Not signed in." };
  }
  const id = field(formData, "id");
  if (!id) {
    return { error: "Missing organization id." };
  }
  const name = field(formData, "name");
  const slug = field(formData, "slug");
  const timezone = field(formData, "timezone");
  const retention = field(formData, "retention_profile");
  const businessCategoryUuid = optional(formData, "business_category_uuid");
  const subscriptionStatus = optional(formData, "subscription_status");
  const subscriptionPlan = optional(formData, "subscription_plan");
  const billingCycle = optional(formData, "billing_cycle");
  const teamMemberLimit = optionalInt(formData, "team_member_limit");
  const healthScore = optionalInt(formData, "health_score");
  const monthlyCents = optionalInt(formData, "plan_monthly_price_cents");
  const trialEndsAt = optional(formData, "trial_ends_at");
  const subscribedAt = optional(formData, "subscribed_at");
  const canceledAt = optional(formData, "subscription_canceled_at");
  if (!name || !slug || !timezone) {
    return { error: "Name, slug, and timezone are required." };
  }
  const body: {
    name: string;
    slug: string;
    timezone: string;
    retention_profile: string;
    business_category_uuid?: string;
    subscription_status?: string;
    subscription_plan?: string;
    plan_monthly_price_cents?: number;
    billing_cycle?: string;
    trial_ends_at?: string;
    subscribed_at?: string;
    subscription_canceled_at?: string;
    team_member_limit?: number;
    health_score?: number;
  } = {
    name,
    slug,
    timezone,
    retention_profile: retention || "standard",
  };
  if (businessCategoryUuid) body.business_category_uuid = businessCategoryUuid;
  if (subscriptionStatus) body.subscription_status = subscriptionStatus;
  if (subscriptionPlan) body.subscription_plan = subscriptionPlan;
  if (typeof monthlyCents === "number")
    body.plan_monthly_price_cents = monthlyCents;
  if (billingCycle) body.billing_cycle = billingCycle;
  if (trialEndsAt) body.trial_ends_at = trialEndsAt;
  if (subscribedAt) body.subscribed_at = subscribedAt;
  if (canceledAt) body.subscription_canceled_at = canceledAt;
  if (typeof teamMemberLimit === "number")
    body.team_member_limit = teamMemberLimit;
  if (typeof healthScore === "number") body.health_score = healthScore;
  try {
    await platformApi.updateOrganization(session.token, id, body);
  } catch (e) {
    if (e instanceof ApiError) {
      return { error: e.message };
    }
    throw e;
  }
  revalidatePath("/organizations");
  revalidatePath(`/organizations/${id}`);
  revalidatePath("/");
  redirect(`/organizations/${id}`);
}

export async function deleteOrganizationFormAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = field(formData, "id");
  if (!id) {
    return { error: "Missing organization id." };
  }
  const session = await getSession();
  if (!session) {
    return { error: "Not signed in." };
  }
  try {
    await platformApi.deleteOrganization(session.token, id);
  } catch (e) {
    if (e instanceof ApiError) {
      return { error: e.message };
    }
    throw e;
  }
  revalidatePath("/organizations");
  revalidatePath("/");
  redirect("/organizations");
}

export async function suspendOrganizationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = field(formData, "id");
  if (!id) return { error: "Missing organization id." };
  const session = await getSession();
  if (!session) return { error: "Not signed in." };
  try {
    await platformApi.suspendOrganization(session.token, id);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  revalidatePath("/organizations");
  revalidatePath(`/organizations/${id}`);
  revalidatePath("/");
  redirect(`/organizations/${id}`);
}

export async function reactivateOrganizationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = field(formData, "id");
  if (!id) return { error: "Missing organization id." };
  const session = await getSession();
  if (!session) return { error: "Not signed in." };
  try {
    await platformApi.reactivateOrganization(session.token, id);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  revalidatePath("/organizations");
  revalidatePath(`/organizations/${id}`);
  revalidatePath("/");
  redirect(`/organizations/${id}`);
}

export async function updatePlatformConfigAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const defaultDueDays = optionalInt(formData, "default_due_days");
  const autoReminderDays = optionalInt(formData, "auto_reminder_days");
  const escalationDays = optionalInt(formData, "escalation_days");
  const smsProvider = optional(formData, "sms_provider");
  const smsFromNumber = optional(formData, "sms_from_number");
  const retentionProfile = optional(formData, "retention_profile");
  const stripePublishableKey = optional(formData, "stripe_publishable_key");
  const stripeSecretKey = optional(formData, "stripe_secret_key");
  const stripeWebhookSecret = optional(formData, "stripe_webhook_signing_secret");
  const stripeDefaultCurrency = optional(formData, "stripe_default_currency");
  const stripeDefaultPriceId = optional(formData, "stripe_default_price_id");
  const stripeIsActive = field(formData, "stripe_is_active") === "on";

  const moduleToggles: Record<string, boolean> = {
    ocr_ops: field(formData, "toggle_ocr_ops") === "on",
    compliance_hub: field(formData, "toggle_compliance_hub") === "on",
    growth_analytics: field(formData, "toggle_growth_analytics") === "on",
  };
  const featureFlags: Record<string, boolean> = {
    predictive_churn: field(formData, "flag_predictive_churn") === "on",
    smart_routing: field(formData, "flag_smart_routing") === "on",
  };

  try {
    await platformApi.updateConfig(session.token, {
      module_toggles: moduleToggles,
      feature_flags: featureFlags,
      workflow_defaults: {
        ...(typeof defaultDueDays === "number"
          ? { default_due_days: defaultDueDays }
          : {}),
        ...(typeof autoReminderDays === "number"
          ? { auto_reminder_days: autoReminderDays }
          : {}),
        ...(typeof escalationDays === "number"
          ? { escalation_days: escalationDays }
          : {}),
      },
      sms_defaults: {
        ...(smsProvider ? { provider: smsProvider } : {}),
        ...(smsFromNumber ? { from_number: smsFromNumber } : {}),
      },
      retention_defaults: {
        ...(retentionProfile ? { default_profile: retentionProfile } : {}),
      },
      ...(userHasPermission(session.user, AppPermission.PlatformTenantsManage)
        ? {
            stripe_integration: {
              ...(stripePublishableKey ? { publishable_key: stripePublishableKey } : {}),
              ...(stripeSecretKey ? { secret_key: stripeSecretKey } : {}),
              ...(stripeWebhookSecret ? { webhook_signing_secret: stripeWebhookSecret } : {}),
              ...(stripeDefaultCurrency
                ? { default_currency: stripeDefaultCurrency.toUpperCase() }
                : {}),
              ...(stripeDefaultPriceId ? { default_price_id: stripeDefaultPriceId } : {}),
              is_active: stripeIsActive,
            },
          }
        : {}),
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/config");
  revalidatePath("/");
  return actionInitial;
}

export async function createDocumentBlueprintIndustryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const label = field(formData, "label");
  const key = optional(formData, "key");
  if (!label) return { error: "Industry name is required." };

  try {
    await platformApi.createDocumentBlueprintIndustry(session.token, {
      label,
      ...(key ? { key } : {}),
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  revalidatePath("/templates/business");
  return actionInitial;
}

export async function createDocumentBlueprintTemplateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const industry = field(formData, "industry");
  const name = field(formData, "name");
  const description = optional(formData, "description");
  if (!industry || !name) {
    return { error: "Industry and template name are required." };
  }

  try {
    await platformApi.createDocumentBlueprintTemplate(session.token, {
      industry,
      name,
      ...(description ? { description } : {}),
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function updateDocumentBlueprintTemplateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const id = field(formData, "id");
  const name = field(formData, "name");
  const descriptionRaw = String(formData.get("description") ?? "").trim();
  const description = descriptionRaw === "" ? null : descriptionRaw;
  if (!id || !name) return { error: "Template id and name are required." };

  try {
    await platformApi.updateDocumentBlueprintTemplate(session.token, id, {
      name,
      description,
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function deleteDocumentBlueprintTemplateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const id = field(formData, "id");
  if (!id) return { error: "Template id is required." };

  try {
    await platformApi.deleteDocumentBlueprintTemplate(session.token, id);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function createDocumentBlueprintTemplateDocumentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const templateId = field(formData, "template_id");
  const docName = field(formData, "name");
  const category = optional(formData, "category");
  const docDescription = optional(formData, "description");
  const requiredRaw = optional(formData, "is_required");
  const is_required = requiredRaw === "0" ? false : true;

  if (!templateId || !docName) {
    return { error: "Template and document name are required." };
  }

  try {
    await platformApi.createDocumentBlueprintTemplateDocument(session.token, templateId, {
      name: docName,
      ...(category ? { category } : {}),
      ...(docDescription ? { description: docDescription } : {}),
      is_required,
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function updateDocumentBlueprintTemplateDocumentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const templateId = field(formData, "template_id");
  const documentId = field(formData, "document_id");
  const docName = field(formData, "name");
  const hasCategoryField = formData.has("category");
  const categoryRaw = String(formData.get("category") ?? "").trim();
  const categoryPayload = hasCategoryField ? (categoryRaw === "" ? null : categoryRaw) : undefined;
  const docDescriptionRaw = String(formData.get("description") ?? "").trim();
  const docDescription = docDescriptionRaw === "" ? null : docDescriptionRaw;
  const requiredRaw = field(formData, "is_required");
  const is_required = requiredRaw === "0" ? false : true;

  if (!templateId || !documentId || !docName) {
    return { error: "Template, document id, and name are required." };
  }

  try {
    await platformApi.updateDocumentBlueprintTemplateDocument(session.token, templateId, documentId, {
      name: docName,
      ...(hasCategoryField ? { category: categoryPayload } : {}),
      description: docDescription,
      is_required,
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function deleteDocumentBlueprintTemplateDocumentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const templateId = field(formData, "template_id");
  const documentId = field(formData, "document_id");
  if (!templateId || !documentId) {
    return { error: "Template and document id are required." };
  }

  try {
    await platformApi.deleteDocumentBlueprintTemplateDocument(session.token, templateId, documentId);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function cloneDocumentBlueprintTemplateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const templateId = field(formData, "template_id");
  const targetIndustry = field(formData, "target_industry");
  if (!templateId || !targetIndustry) {
    return { error: "Template and target industry are required." };
  }

  try {
    await platformApi.cloneDocumentBlueprintTemplate(session.token, templateId, {
      target_industry: targetIndustry,
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function publishDocumentBlueprintTemplateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const templateId = field(formData, "template_id");
  if (!templateId) return { error: "Template id is required." };

  try {
    await platformApi.publishDocumentBlueprintTemplate(session.token, templateId);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function createDocumentBlueprintIndustryFormAction(
  formData: FormData,
): Promise<void> {
  const base = "/templates/business";
  const result = await createDocumentBlueprintIndustryAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}?industry_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}?notice=industry_created`);
}

export async function updateDocumentBlueprintIndustryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const industry = field(formData, "industry");
  if (!industry) return { error: "Business type is required." };

  const label = optional(formData, "label");
  const statusRaw = optional(formData, "status");
  const status =
    statusRaw === "archived"
      ? "archived"
      : statusRaw === "active"
        ? "active"
        : undefined;

  try {
    await platformApi.updateDocumentBlueprintIndustry(session.token, industry, {
      ...(label ? { label } : {}),
      ...(status ? { status } : {}),
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  revalidatePath("/templates/business");
  return actionInitial;
}

export async function deleteDocumentBlueprintIndustryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const industry = field(formData, "industry");
  if (!industry) return { error: "Business type is required." };

  try {
    await platformApi.deleteDocumentBlueprintIndustry(session.token, industry);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  revalidatePath("/templates/business");
  return actionInitial;
}

export async function createDocumentBlueprintCategoryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const name = field(formData, "name");
  const industry = field(formData, "industry");
  if (!industry || !name) {
    return {
      error:
        "Select a business using “Categories for selected business”, then enter a category name.",
    };
  }
  const position = optionalInt(formData, "position");
  const statusValue = optional(formData, "status");
  const status =
    statusValue === "inactive"
      ? "inactive"
      : statusValue === "active"
        ? "active"
        : undefined;
  const publishScope = field(formData, "published_to_all_businesses");
  const published_to_all_businesses = publishScope === "1";

  try {
    await platformApi.createDocumentBlueprintCategory(session.token, {
      industry,
      name,
      ...(typeof position === "number" ? { position } : {}),
      ...(status ? { status } : {}),
      published_to_all_businesses,
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function createDocumentBlueprintDocumentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const name = field(formData, "name");
  const industry = field(formData, "industry");
  if (!industry || !name) {
    return {
      error:
        "Select a business using the dropdown at the top of the tab, then enter a document name.",
    };
  }
  const category = optional(formData, "category");
  const defaultDescription = optional(formData, "default_description");
  const position = optionalInt(formData, "position");
  const publishScope = field(formData, "published_to_all_businesses");
  const published_to_all_businesses = publishScope === "1";

  try {
    await platformApi.createDocumentBlueprintDocument(session.token, {
      industry,
      name,
      ...(category ? { category } : {}),
      ...(defaultDescription ? { default_description: defaultDescription } : {}),
      max_size_mb: 20,
      ...(typeof position === "number" ? { position } : {}),
      published_to_all_businesses,
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function createDocumentBlueprintTemplateFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await createDocumentBlueprintTemplateAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&template_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=template_created`);
}

const BLUEPRINT_DOC_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isBlueprintDocUuid(value: string): boolean {
  return BLUEPRINT_DOC_ID_RE.test(value);
}

/** Create a default template from blueprint library rows, attach checklist lines, and publish in one step. */
export async function createAndPublishBlueprintTemplateFromLibraryFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const session = await getSession();
  if (!session) {
    redirect(`${base}&template_error=${encodeURIComponent("Not signed in.")}`);
  }
  if (!userHasPermission(session.user, AppPermission.PlatformTenantsManage)) {
    redirect(`${base}&template_error=${encodeURIComponent("Forbidden.")}`);
  }

  const industry = field(formData, "industry");
  const name = field(formData, "name");
  const description = optional(formData, "description");
  const linesRaw = field(formData, "lines_json");
  const allowedRaw = field(formData, "allowed_blueprint_ids");

  if (!industry || !name) {
    redirect(`${base}&template_error=${encodeURIComponent("Industry and template name are required.")}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(linesRaw || "[]");
  } catch {
    redirect(`${base}&template_error=${encodeURIComponent("Invalid document payload.")}`);
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    redirect(
      `${base}&template_error=${encodeURIComponent("Add at least one document from the library.")}`,
    );
  }

  const maxLines = 80;
  if (parsed.length > maxLines) {
    redirect(`${base}&template_error=${encodeURIComponent("Too many checklist lines.")}`);
  }

  const allowedIds = new Set(
    allowedRaw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0),
  );

  if (allowedIds.size === 0) {
    redirect(`${base}&template_error=${encodeURIComponent("No library documents available for this business type.")}`);
  }

  const normalized: Array<{ name: string; category?: string; description?: string }> = [];
  const seenLineIds = new Set<string>();

  for (const row of parsed) {
    if (!row || typeof row !== "object") {
      redirect(`${base}&template_error=${encodeURIComponent("Invalid document payload.")}`);
    }
    const obj = row as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim() : "";
    const docName = typeof obj.name === "string" ? obj.name.trim() : "";
    const categoryRaw = typeof obj.category === "string" ? obj.category.trim() : "";
    const descRaw =
      typeof obj.default_description === "string" ? obj.default_description.trim() : "";

    if (!id || !isBlueprintDocUuid(id) || !allowedIds.has(id)) {
      redirect(`${base}&template_error=${encodeURIComponent("Invalid document selection.")}`);
    }
    if (seenLineIds.has(id)) {
      redirect(`${base}&template_error=${encodeURIComponent("Duplicate documents in checklist.")}`);
    }
    seenLineIds.add(id);

    if (!docName) {
      redirect(`${base}&template_error=${encodeURIComponent("Each document must have a name.")}`);
    }

    normalized.push({
      name: docName,
      ...(categoryRaw ? { category: categoryRaw } : {}),
      ...(descRaw ? { description: descRaw } : {}),
    });
  }

  let templateId: string;
  try {
    const template = await platformApi.createDocumentBlueprintTemplate(session.token, {
      industry,
      name,
      ...(description ? { description } : {}),
    });
    templateId = template.id;

    for (let i = 0; i < normalized.length; i++) {
      const row = normalized[i]!;
      await platformApi.createDocumentBlueprintTemplateDocument(session.token, templateId, {
        name: row.name,
        ...(row.category ? { category: row.category } : {}),
        ...(row.description ? { description: row.description } : {}),
        position: i + 1,
      });
    }

    await platformApi.publishDocumentBlueprintTemplate(session.token, templateId);
  } catch (e) {
    const msg = e instanceof ApiError ? e.message : "Failed to create and publish template.";
    redirect(`${base}&template_error=${encodeURIComponent(msg)}`);
  }

  revalidatePath("/templates");
  redirect(
    `${base}&notice=template_published&published_template=${encodeURIComponent(templateId)}`,
  );
}

export async function createDocumentBlueprintCategoryFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await createDocumentBlueprintCategoryAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&category_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=category_created`);
}

export async function createDocumentBlueprintCategoryMultiAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const name = field(formData, "name");
  if (!name) return { error: "Category name is required." };

  const industries = formData
    .getAll("industries[]")
    .map((v) => String(v).trim())
    .filter((v) => v.length > 0);
  if (industries.length === 0) {
    return { error: "Select at least one business." };
  }

  const statusValue = optional(formData, "status");
  const status =
    statusValue === "inactive"
      ? "inactive"
      : statusValue === "active"
        ? "active"
        : undefined;

  try {
    for (const industry of industries) {
      await platformApi.createDocumentBlueprintCategory(session.token, {
        industry,
        name,
        ...(status ? { status } : {}),
      });
    }
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function createDocumentBlueprintCategoryMultiFormAction(
  formData: FormData,
): Promise<void> {
  await createDocumentBlueprintCategoryMultiAction(actionInitial, formData);
}

export async function updateDocumentBlueprintIndustryFormAction(
  formData: FormData,
): Promise<void> {
  const base = "/templates/business";
  const result = await updateDocumentBlueprintIndustryAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}?industry_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}?notice=industry_updated`);
}

export async function deleteDocumentBlueprintIndustryFormAction(
  formData: FormData,
): Promise<void> {
  const base = "/templates/business";
  const result = await deleteDocumentBlueprintIndustryAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}?industry_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}?notice=industry_deleted`);
}

export async function getBlueprintIndustryTenantUsageAction(industryKey: string): Promise<
  | { ok: true; blocking_tenant_count: number; can_delete: boolean }
  | { ok: false; error: string }
> {
  const session = await getSession();
  if (!session) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const data = await platformApi.documentBlueprintIndustryTenantUsage(
      session.token,
      industryKey,
    );
    return {
      ok: true,
      blocking_tenant_count: data.blocking_tenant_count,
      can_delete: data.can_delete,
    };
  } catch (e) {
    if (e instanceof ApiError) {
      return { ok: false, error: e.message };
    }
    throw e;
  }
}

export async function deleteBlueprintIndustryModalAction(industryKey: string): Promise<
  | { ok: true }
  | { ok: false; code: string; message: string; tenantCount?: number }
> {
  const session = await getSession();
  if (!session) {
    return { ok: false, code: "unauthenticated", message: "Not signed in." };
  }
  try {
    await platformApi.deleteDocumentBlueprintIndustry(session.token, industryKey);
    revalidatePath("/templates");
    revalidatePath("/templates/business");
    return { ok: true };
  } catch (e) {
    if (e instanceof ApiError) {
      let tenantCount: number | undefined;
      if (
        typeof e.details === "object" &&
        e.details !== null &&
        "tenant_count" in e.details &&
        typeof (e.details as { tenant_count: unknown }).tenant_count === "number"
      ) {
        tenantCount = (e.details as { tenant_count: number }).tenant_count;
      }
      return { ok: false, code: e.code, message: e.message, tenantCount };
    }
    throw e;
  }
}

export async function archiveBlueprintIndustryModalAction(
  industryKey: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "Not signed in." };
  }
  try {
    await platformApi.archiveDocumentBlueprintIndustry(session.token, industryKey);
    revalidatePath("/templates");
    revalidatePath("/templates/business");
    return { ok: true };
  } catch (e) {
    if (e instanceof ApiError) {
      return { ok: false, message: e.message };
    }
    throw e;
  }
}

export async function updateDocumentBlueprintCategoryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const id = field(formData, "id");
  if (!id) return { error: "Category id is required." };

  const name = optional(formData, "name");
  const statusValue = optional(formData, "status");
  const status =
    statusValue === "inactive"
      ? "inactive"
      : statusValue === "active"
        ? "active"
        : undefined;
  const position = optionalInt(formData, "position");
  const publishRaw = optional(formData, "published_to_all_businesses");
  const published_to_all_businesses =
    publishRaw === "0" || publishRaw === "1" ? publishRaw === "1" : undefined;
  const portalRaw = optional(formData, "visible_to_tenants");
  const visible_to_tenants =
    portalRaw === "0" || portalRaw === "1" ? portalRaw === "1" : undefined;

  try {
    await platformApi.updateDocumentBlueprintCategory(session.token, id, {
      ...(name ? { name } : {}),
      ...(status ? { status } : {}),
      ...(typeof position === "number" ? { position } : {}),
      ...(published_to_all_businesses !== undefined
        ? { published_to_all_businesses }
        : {}),
      ...(visible_to_tenants !== undefined ? { visible_to_tenants } : {}),
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function deleteDocumentBlueprintCategoryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const id = field(formData, "id");
  if (!id) return { error: "Category id is required." };

  try {
    await platformApi.deleteDocumentBlueprintCategory(session.token, id);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function createDocumentBlueprintDocumentFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await createDocumentBlueprintDocumentAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&document_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=document_created`);
}

export async function updateDocumentBlueprintCategoryFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const portalRaw = optional(formData, "visible_to_tenants");
  const savingAsPublished = portalRaw === "1";
  const categoryId = field(formData, "id");

  const result = await updateDocumentBlueprintCategoryAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&category_error=${encodeURIComponent(result.error)}`);
  }
  if (savingAsPublished && categoryId) {
    redirect(
      `${base}&notice=category_published&published_category=${encodeURIComponent(categoryId)}`,
    );
  }
  redirect(`${base}&notice=category_updated`);
}

export async function deleteDocumentBlueprintCategoryFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await deleteDocumentBlueprintCategoryAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&category_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=category_deleted`);
}

export async function updateDocumentBlueprintDocumentFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const intent = optional(formData, "document_intent");
  const publishing = intent === "publish";
  const docId = field(formData, "id");

  const result = await updateDocumentBlueprintDocumentAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&document_error=${encodeURIComponent(result.error)}`);
  }
  if (publishing && docId) {
    redirect(
      `${base}&notice=document_published&published_document=${encodeURIComponent(docId)}`,
    );
  }
  redirect(`${base}&notice=document_updated`);
}

export async function deleteDocumentBlueprintDocumentFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await deleteDocumentBlueprintDocumentAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&document_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=document_deleted`);
}

export async function updateDocumentBlueprintDocumentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const id = field(formData, "id");
  if (!id) return { error: "Document id is required." };

  const name = optional(formData, "name");
  const category = optional(formData, "category");
  const defaultDescription = optional(formData, "default_description");
  const intent = optional(formData, "document_intent");
  const publishing = intent === "publish";

  const statusValue = optional(formData, "status");
  let status: "active" | "inactive" | undefined;
  if (publishing) {
    status = "active";
  } else if (statusValue === "inactive") {
    status = "inactive";
  } else if (statusValue === "active") {
    status = "active";
  }
  const position = optionalInt(formData, "position");
  const publishRaw = optional(formData, "published_to_all_businesses");
  const published_to_all_businesses =
    publishRaw === "0" || publishRaw === "1" ? publishRaw === "1" : undefined;

  try {
    await platformApi.updateDocumentBlueprintDocument(session.token, id, {
      ...(name ? { name } : {}),
      ...(category ? { category } : {}),
      ...(defaultDescription ? { default_description: defaultDescription } : {}),
      ...(status ? { status } : {}),
      ...(typeof position === "number" ? { position } : {}),
      ...(published_to_all_businesses !== undefined
        ? { published_to_all_businesses }
        : {}),
    });
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function deleteDocumentBlueprintDocumentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not signed in." };

  const id = field(formData, "id");
  if (!id) return { error: "Document id is required." };

  try {
    await platformApi.deleteDocumentBlueprintDocument(session.token, id);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  revalidatePath("/templates");
  return actionInitial;
}

export async function cloneDocumentBlueprintTemplateFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await cloneDocumentBlueprintTemplateAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&template_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=template_cloned`);
}

export async function publishDocumentBlueprintTemplateFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const templateId = field(formData, "template_id");

  const result = await publishDocumentBlueprintTemplateAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&template_error=${encodeURIComponent(result.error)}`);
  }
  if (templateId) {
    redirect(`${base}&notice=template_published&published_template=${encodeURIComponent(templateId)}`);
  }
  redirect(`${base}&notice=template_published`);
}

export async function updateDocumentBlueprintTemplateFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await updateDocumentBlueprintTemplateAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&template_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=template_updated`);
}

export async function deleteDocumentBlueprintTemplateFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await deleteDocumentBlueprintTemplateAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&template_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=template_deleted`);
}

export async function createDocumentBlueprintTemplateDocumentFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await createDocumentBlueprintTemplateDocumentAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&template_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=template_document_created`);
}

export async function updateDocumentBlueprintTemplateDocumentFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await updateDocumentBlueprintTemplateDocumentAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&template_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=template_document_updated`);
}

export async function deleteDocumentBlueprintTemplateDocumentFormAction(
  formData: FormData,
): Promise<void> {
  const base = templatesControlPanelBasePath(formData);
  const result = await deleteDocumentBlueprintTemplateDocumentAction(actionInitial, formData);
  if (result.error) {
    redirect(`${base}&template_error=${encodeURIComponent(result.error)}`);
  }
  redirect(`${base}&notice=template_document_deleted`);
}

export async function createOperatorUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) {
    return { error: "Not signed in." };
  }
  const name = field(formData, "name");
  const email = field(formData, "email");
  const password = String(formData.get("password") ?? "");
  const passwordConfirmation = String(formData.get("password_confirmation") ?? "");
  const role = field(formData, "role");
  if (!name || !email || !password || !role) {
    return { error: "Name, email, password, and role are required." };
  }
  let created;
  try {
    created = await platformApi.createOperatorUser(session.token, {
      name,
      email,
      password,
      password_confirmation: passwordConfirmation,
      role,
    });
  } catch (e) {
    if (e instanceof ApiError) {
      return { error: e.message };
    }
    throw e;
  }
  revalidatePath("/team");
  redirect(`/team/${created.id}`);
}

export async function updateOperatorUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) {
    return { error: "Not signed in." };
  }
  const id = field(formData, "id");
  if (!id) {
    return { error: "Missing user id." };
  }
  const name = field(formData, "name");
  const email = field(formData, "email");
  const role = field(formData, "role");
  const password = String(formData.get("password") ?? "");
  const passwordConfirmation = String(
    formData.get("password_confirmation") ?? "",
  );
  if (!name || !email || !role) {
    return { error: "Name, email, and role are required." };
  }
  const body: {
    name: string;
    email: string;
    role: string;
    password?: string;
    password_confirmation?: string;
  } = { name, email, role };
  if (password.length > 0) {
    body.password = password;
    body.password_confirmation = passwordConfirmation;
  }
  try {
    await platformApi.updateOperatorUser(session.token, id, body);
  } catch (e) {
    if (e instanceof ApiError) {
      return { error: e.message };
    }
    throw e;
  }
  revalidatePath("/team");
  revalidatePath(`/team/${id}`);
  redirect(`/team/${id}`);
}

export async function deleteOperatorUserFormAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = field(formData, "id");
  if (!id) {
    return { error: "Missing user id." };
  }
  const session = await getSession();
  if (!session) {
    return { error: "Not signed in." };
  }
  try {
    await platformApi.deleteOperatorUser(session.token, id);
  } catch (e) {
    if (e instanceof ApiError) {
      return { error: e.message };
    }
    throw e;
  }
  revalidatePath("/team");
  redirect("/team");
}
