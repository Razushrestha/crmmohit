"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  ChevronRight,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
  ImagePlus,
  PhoneCall,
  Save,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { BUSINESS_TYPE_OPTIONS } from "@/config/business-types";
import {
  DEFAULT_TEMPLATE_NAME,
  InvitationEmailPreviewFramed,
} from "@/components/features/settings/invitation-email-preview";
import { SettingsBreadcrumb } from "@/components/features/settings/settings-breadcrumb";
import {
  authKeys,
  useMe,
  useOrganizationSettings,
  useUpdateOrganizationSettings,
} from "@/hooks/use-auth";
import { ApiError } from "@/lib/api/errors";
import { toUserMessage } from "@/lib/api/form-errors";
import {
  DEFAULT_BRAND_SETTINGS,
  isValidHexColor,
  TWEAKS_CHANGE_EVENT,
  TWEAKS_STORAGE_KEY,
} from "@/lib/branding";
import type {
  MessagingDriver,
  OrganizationSettings,
  SmsVerifyInput,
  UpdateOrganizationSettingsInput,
} from "@/lib/api/schemas/auth";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SMS_DOCS: Record<string, string> = {
  twilio: "https://www.twilio.com/docs/usage/api",
  clicksend: "https://developers.clicksend.com/docs/rest/v3/",
  telnyx: "https://developers.telnyx.com/api/messaging/messages",
  plivo: "https://www.plivo.com/docs/sms/",
  vonage: "https://developer.vonage.com/messaging/sms/overview",
  messagebird: "https://developers.messagebird.com/api/messages",
  sinch: "https://sinch.readme.io/docs/sms-introduction",
} as const;

const SMS_CONSOLES: Partial<Record<string, string>> = {
  twilio: "https://console.twilio.com",
  clicksend: "https://dashboard.clicksend.com",
  telnyx: "https://portal.telnyx.com",
  plivo: "https://console.plivo.com",
  vonage: "https://dashboard.nexmo.com",
  messagebird: "https://app.messagebird.com",
  sinch: "https://dashboard.sinch.com",
} as const;

const THEME_PRESETS = [
  "#3b82f6",
  "#10b981",
  "#8b5cf6",
  "#f97316",
  "#ef4444",
  "#686FB1",
] as const;

type FormState = OrganizationSettings["settings"];

const DEFAULT_FORM_UI: FormState["ui"] = {
  sidebar_variant: "inset",
  sidebar_style: "plain",
  density: "comfortable",
  start_screen: "dashboard",
};

function normalizeFormState(
  s: OrganizationSettings["settings"] | null | undefined,
): FormState {
  if (!s) {
    throw new Error("normalizeFormState: settings missing");
  }
  return {
    ...s,
    ui: { ...DEFAULT_FORM_UI, ...s.ui },
    sms: {
      invitation_template: s.sms?.invitation_template ?? "standard",
    },
    documents: {
      allow_portal_upload_after_due_at: s.documents?.allow_portal_upload_after_due_at ?? true,
    },
    integrations: {
      twilio: {
        account_sid: s.integrations?.twilio?.account_sid ?? "",
        from_number: s.integrations?.twilio?.from_number ?? "",
        is_configured: s.integrations?.twilio?.is_configured ?? false,
      },
      messaging: {
        driver: (s.integrations?.messaging?.driver as MessagingDriver) ?? "twilio",
        is_configured:
          s.integrations?.messaging?.is_configured ?? s.integrations?.twilio?.is_configured ?? false,
        twilio: {
          account_sid: s.integrations?.messaging?.twilio?.account_sid ?? s.integrations?.twilio?.account_sid ?? "",
          from_number: s.integrations?.messaging?.twilio?.from_number ?? s.integrations?.twilio?.from_number ?? "",
        },
        clicksend: {
          username: s.integrations?.messaging?.clicksend?.username ?? "",
          from_number: s.integrations?.messaging?.clicksend?.from_number ?? "",
        },
        telnyx: {
          from_number: s.integrations?.messaging?.telnyx?.from_number ?? "",
          messaging_profile_id: s.integrations?.messaging?.telnyx?.messaging_profile_id ?? "",
        },
        plivo: {
          auth_id: s.integrations?.messaging?.plivo?.auth_id ?? "",
          from_number: s.integrations?.messaging?.plivo?.from_number ?? "",
        },
        vonage: {
          api_key: s.integrations?.messaging?.vonage?.api_key ?? "",
          from_number: s.integrations?.messaging?.vonage?.from_number ?? "",
        },
        messagebird: {
          from_number: s.integrations?.messaging?.messagebird?.from_number ?? "",
        },
        sinch: {
          service_plan_id: s.integrations?.messaging?.sinch?.service_plan_id ?? "",
          from_number: s.integrations?.messaging?.sinch?.from_number ?? "",
          api_host: s.integrations?.messaging?.sinch?.api_host ?? "us.sms.api.sinch.com",
        },
      },
    },
  };
}

type SmsInvitationTemplate = FormState["sms"]["invitation_template"];

/**
 * Mirrors `App\Support\Portal\RequestInvitationSmsText` for the Brand preview.
 */
function buildInvitationSmsBody(
  template: SmsInvitationTemplate,
  applicantName: string,
  organizationName: string,
  templateName: string,
  magicLink: string,
): string {
  const name = applicantName.trim() || "there";
  const org = organizationName.trim() || "Your team";
  const checklist = templateName.trim() || null;
  const first = name.split(/\s+/)[0] ?? "there";
  const detailedSecond =
    checklist !== null
      ? `Documents are now required for your ${checklist} application.`
      : "Documents are now required for your application.";
  if (template === "short") {
    return `Hi ${first},\n\nDocuments have been requested for your application.\n\nPlease upload them via your secure portal:\n${magicLink}`;
  }
  if (template === "detailed") {
    return `Hi ${first},\n\n${detailedSecond}\n\nPlease access your secure portal to review the requested items and submit them before the due date:\n${magicLink}`;
  }
  return `Hi ${first},\n\n${org} has requested documents for your application.\n\nPlease review the requirements and upload your files through your secure portal:\n${magicLink}`;
}

function normalizeE164OrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  return /^\+[1-9]\d{1,14}$/u.test(trimmed) ? trimmed : null;
}

function normalizeTwilioSidOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  return /^AC[a-fA-F0-9]{32}$/.test(trimmed) ? trimmed : null;
}

function toBusinessLabel(value: string | null | undefined): string {
  if (!value) return "Not selected";
  return (
    BUSINESS_TYPE_OPTIONS.find((opt) => opt.value === value)?.label ??
    "Custom business type"
  );
}

function applyUiTweaks(state: FormState) {
  if (typeof window === "undefined") return;
  const next = {
    brandName:
      state.branding.title_text?.trim() || DEFAULT_BRAND_SETTINGS.brandName,
    brandColor:
      state.branding.theme_color && isValidHexColor(state.branding.theme_color)
        ? state.branding.theme_color
        : DEFAULT_BRAND_SETTINGS.brandColor,
    brandLogoDataUrl: state.branding.logo_light_url,
    density: state.ui.density,
    startScreen: state.ui.start_screen,
    sidebarVariant: state.ui.sidebar_variant,
    sidebarStyle: state.ui.sidebar_style,
  };
  window.localStorage.setItem(TWEAKS_STORAGE_KEY, JSON.stringify(next));
  document.documentElement.style.setProperty("--primary", next.brandColor);
  document.documentElement.style.setProperty("--ring", next.brandColor);
  document.documentElement.style.setProperty("--sidebar-primary", next.brandColor);
  document.documentElement.setAttribute("data-density", next.density);
  document.cookie = `start_screen=${next.startScreen}; path=/; max-age=${60 * 60 * 24 * 365}`;
  window.dispatchEvent(new Event(TWEAKS_CHANGE_EVENT));
}

const BRAND_TABS = ["logos", "text", "theme", "email", "sms"] as const;
type BrandTab = (typeof BRAND_TABS)[number];
type SettingsSection = "brand" | "channels";

function isBrandTab(s: string | null): s is BrandTab {
  return s !== null && (BRAND_TABS as readonly string[]).includes(s);
}

export function OrganizationSettingsPage({
  section = "brand",
}: {
  section?: SettingsSection;
}) {
  const searchParams = useSearchParams();
  const me = useMe();
  const query = useOrganizationSettings();
  const save = useUpdateOrganizationSettings();
  const qc = useQueryClient();
  const [state, setState] = React.useState<FormState | null>(null);

  const [messagingSecretInput, setMessagingSecretInput] = React.useState("");
  const [clearMessaging, setClearMessaging] = React.useState(false);
  const [verifyLoading, setVerifyLoading] = React.useState(false);
  const didInitFromQuery = React.useRef(false);

  React.useEffect(() => {
    if (!query.data) return;
    if (didInitFromQuery.current) return;
    setState(normalizeFormState(query.data.settings));
    setMessagingSecretInput("");
    setClearMessaging(false);
    didInitFromQuery.current = true;
  }, [query.data]);

  const onFile =
    (field: "logo_dark_url" | "logo_light_url" | "favicon_url") =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : null;
        if (!result) return;
        setState((prev) =>
          prev
            ? { ...prev, branding: { ...prev.branding, [field]: result } }
            : prev,
        );
      };
      reader.readAsDataURL(file);
    };

  function buildSettingsPayload(
    s: FormState,
  ): UpdateOrganizationSettingsInput["settings"] {
    const m = s.integrations?.messaging;
    if (!m?.driver) {
      return { ...s } as UpdateOrganizationSettingsInput["settings"];
    }
    const d = m.driver;
    const sub: Record<string, string | null> = {};
    const setSecret = (k: string) => {
      if (clearMessaging) {
        sub[k] = "";
        return;
      }
      if (messagingSecretInput.trim()) {
        sub[k] = messagingSecretInput.trim();
      }
    };
    if (d === "twilio") {
      // Keep legacy/encrypted display values out of validation payload.
      sub.account_sid = normalizeTwilioSidOrNull(m.twilio?.account_sid);
      sub.from_number = normalizeE164OrNull(m.twilio?.from_number);
      setSecret("auth_token");
    } else if (d === "clicksend") {
      sub.username = m.clicksend?.username?.trim() || null;
      sub.from_number = normalizeE164OrNull(m.clicksend?.from_number);
      setSecret("api_key");
    } else if (d === "telnyx") {
      sub.from_number = normalizeE164OrNull(m.telnyx?.from_number);
      if (m.telnyx?.messaging_profile_id?.trim()) {
        sub.messaging_profile_id = m.telnyx.messaging_profile_id.trim();
      }
      setSecret("api_key");
    } else if (d === "plivo") {
      sub.auth_id = m.plivo?.auth_id?.trim() || null;
      sub.from_number = normalizeE164OrNull(m.plivo?.from_number);
      setSecret("auth_token");
    } else if (d === "vonage") {
      sub.api_key = m.vonage?.api_key?.trim() || null;
      sub.from_number = normalizeE164OrNull(m.vonage?.from_number);
      setSecret("api_secret");
    } else if (d === "messagebird") {
      sub.from_number = normalizeE164OrNull(m.messagebird?.from_number);
      setSecret("access_key");
    } else {
      sub.service_plan_id = m.sinch?.service_plan_id?.trim() || null;
      sub.from_number = normalizeE164OrNull(m.sinch?.from_number);
      if (m.sinch?.api_host?.trim()) {
        sub.api_host = m.sinch.api_host.trim();
      }
      setSecret("api_token");
    }
    return {
      ...s,
      integrations: {
        ...s.integrations,
        messaging: {
          driver: d,
          is_configured: s.integrations?.messaging?.is_configured ?? false,
          [d]: sub,
        },
      },
    } as UpdateOrganizationSettingsInput["settings"];
  }

  async function onTestSms() {
    if (!state) return;
    const d = state.integrations?.messaging?.driver ?? "twilio";
    const m = state.integrations?.messaging;
    if (!m) return;
    const v: Partial<SmsVerifyInput> = { driver: d as SmsVerifyInput["driver"], from_number: "" };
    if (d === "twilio") {
      v.from_number = m.twilio?.from_number?.trim() || "";
      v.account_sid = m.twilio?.account_sid?.trim() || "";
    } else if (d === "clicksend") v.from_number = m.clicksend?.from_number?.trim() || "";
    else if (d === "telnyx") v.from_number = m.telnyx?.from_number?.trim() || "";
    else if (d === "plivo") v.from_number = m.plivo?.from_number?.trim() || "";
    else if (d === "vonage") v.from_number = m.vonage?.from_number?.trim() || "";
    else if (d === "messagebird") v.from_number = m.messagebird?.from_number?.trim() || "";
    else v.from_number = m.sinch?.from_number?.trim() || "";

    if (v.from_number && !v.from_number.startsWith("+")) {
      toast.error("From number must be in E.164, starting with +.");
      return;
    }
    if (!messagingSecretInput.trim() && !m.is_configured) {
      toast.error("Paste the provider secret to test, or save credentials first.");
      return;
    }
    if (!messagingSecretInput.trim()) {
      toast.error("Paste the secret in the field to run a test—saved secrets are not shown back.");
      return;
    }
    if (d === "twilio") {
      (v as SmsVerifyInput).auth_token = messagingSecretInput.trim();
    } else if (d === "clicksend") {
      (v as SmsVerifyInput).username = m.clicksend?.username?.trim() || "";
      (v as SmsVerifyInput).api_key = messagingSecretInput.trim();
    } else if (d === "telnyx") (v as SmsVerifyInput).api_key = messagingSecretInput.trim();
    else if (d === "plivo") {
      (v as SmsVerifyInput).auth_id = m.plivo?.auth_id?.trim() || "";
      (v as SmsVerifyInput).auth_token = messagingSecretInput.trim();
    } else if (d === "vonage") {
      (v as SmsVerifyInput).api_key = m.vonage?.api_key?.trim() || "";
      (v as SmsVerifyInput).api_secret = messagingSecretInput.trim();
    } else if (d === "messagebird") (v as SmsVerifyInput).access_key = messagingSecretInput.trim();
    else {
      (v as SmsVerifyInput).api_token = messagingSecretInput.trim();
      (v as SmsVerifyInput).service_plan_id = m.sinch?.service_plan_id?.trim() || "";
      (v as SmsVerifyInput).api_host = m.sinch?.api_host?.trim() || "us.sms.api.sinch.com";
    }
    if (d === "telnyx" && m.telnyx?.messaging_profile_id?.trim()) {
      (v as SmsVerifyInput).messaging_profile_id = m.telnyx.messaging_profile_id.trim();
    }
    if (!v.from_number) {
      toast.error("Add a From number before testing.");
      return;
    }
    if (d === "twilio" && !(v as SmsVerifyInput).account_sid) {
      toast.error("Add a Twilio Account SID before testing.");
      return;
    }
    if (d === "plivo" && !(v as SmsVerifyInput).auth_id) {
      toast.error("Add a Plivo Auth ID before testing.");
      return;
    }
    if (d === "clicksend" && !(v as SmsVerifyInput).username) {
      toast.error("Add a ClickSend username before testing.");
      return;
    }
    if (d === "vonage" && !(v as SmsVerifyInput).api_key) {
      toast.error("Add a Vonage API key before testing.");
      return;
    }
    if (d === "sinch" && !(v as SmsVerifyInput).service_plan_id) {
      toast.error("Add a Sinch service plan id before testing.");
      return;
    }
    setVerifyLoading(true);
    try {
      const res = await fetch("/api/auth/settings/organization/integrations/sms/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...v, driver: d, from_number: v.from_number } as SmsVerifyInput),
      });
      const j = (await res.json()) as {
        data?: { ok: true };
        error?: { message?: string; code?: string; details?: unknown } | null;
      };
      if (j.error) {
        toast.error(j.error.message ?? "Could not verify this SMS connection.");
        return;
      }
      if (j.data?.ok) {
        toast.success("The provider accepted these credentials.");
      }
    } catch {
      toast.error("Network error while testing the SMS connection.");
    } finally {
      setVerifyLoading(false);
    }
  }

  async function onSave() {
    if (!state) return;
    try {
      const saved = await save.mutateAsync({
        settings: buildSettingsPayload(state),
      });
      const next = normalizeFormState(saved.settings);
      setState(next);
      applyUiTweaks(next);
      setMessagingSecretInput("");
      setClearMessaging(false);
      toast.success("Settings updated.");
      await qc.invalidateQueries({ queryKey: authKeys.me });
    } catch (error) {
      toast.error(toUserMessage(error));
    }
  }

  React.useEffect(() => {
    if (!state) return;
    applyUiTweaks(state);
  }, [
    state?.branding.theme_color,
    state?.branding.title_text,
    state?.branding.logo_light_url,
    state?.ui.density,
    state?.ui.sidebar_style,
    state?.ui.sidebar_variant,
    state?.ui.start_screen,
  ]);

  if (query.isLoading || !state) {
    return (
      <div className="text-muted-foreground flex items-center gap-2 py-10 text-sm">
        <Loader2 className="size-4 animate-spin" />
        Loading settings…
      </div>
    );
  }
  if (query.isError) {
    return (
      <p className="text-destructive text-sm">
        {query.error instanceof ApiError
          ? query.error.message
          : "Could not load organization settings."}
      </p>
    );
  }

  const isChannelsSection = section === "channels";
  const businessType = query.data?.business_type;
  const organizationName = me.data?.organization?.name ?? "Your organization";
  const companyName =
    state.branding.title_text?.trim() || organizationName || "Your organization";
  const tabParam = searchParams.get("tab");
  const initialTab: BrandTab | "channels" = isChannelsSection
    ? "channels"
    : isBrandTab(tabParam)
      ? tabParam
      : "logos";

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <SettingsBreadcrumb
          items={[
            { label: "Settings", href: "/settings" },
            { label: isChannelsSection ? "Channels" : "Brand" },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isChannelsSection ? "Channels" : "Brand"}
          </h1>
          <p className="text-muted-foreground text-sm">
            {isChannelsSection
              ? "Configure messaging providers for SMS, call and upcoming WhatsApp channels."
              : "Logos, theme, email and SMS invitation copy, and default UI preferences."}
          </p>
        </div>
        <Button onClick={() => void onSave()} disabled={save.isPending}>
          {save.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Save className="size-4" aria-hidden />
          )}
          Save Changes
        </Button>
      </div>

      <Card>
        <CardContent className="flex items-center justify-between gap-3 pt-6">
          <div className="flex items-center gap-2">
            <Building2 className="text-muted-foreground size-4" />
            <span className="text-sm font-medium">Business Type</span>
          </div>
          <Badge variant="secondary">{toBusinessLabel(businessType)}</Badge>
        </CardContent>
      </Card>

      <Tabs key={initialTab} defaultValue={initialTab} className="space-y-4">
        {!isChannelsSection ? (
          <TabsList className="grid w-full max-w-4xl grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            <TabsTrigger value="logos">Logos</TabsTrigger>
            <TabsTrigger value="text">Text</TabsTrigger>
            <TabsTrigger value="theme">Theme</TabsTrigger>
            <TabsTrigger value="email">Email</TabsTrigger>
            <TabsTrigger value="sms">SMS</TabsTrigger>
          </TabsList>
        ) : null}

        {!isChannelsSection ? (
        <>
        <TabsContent value="logos" className="space-y-4">
          <ImageField
            label="Logo Dark"
            value={state.branding.logo_dark_url}
            onChange={onFile("logo_dark_url")}
            onClear={() =>
              setState((prev) =>
                prev
                  ? {
                      ...prev,
                      branding: { ...prev.branding, logo_dark_url: null },
                    }
                  : prev,
              )
            }
          />
          <ImageField
            label="Logo Light"
            value={state.branding.logo_light_url}
            onChange={onFile("logo_light_url")}
            onClear={() =>
              setState((prev) =>
                prev
                  ? {
                      ...prev,
                      branding: { ...prev.branding, logo_light_url: null },
                    }
                  : prev,
              )
            }
          />
          <ImageField
            label="Favicon"
            value={state.branding.favicon_url}
            onChange={onFile("favicon_url")}
            onClear={() =>
              setState((prev) =>
                prev
                  ? { ...prev, branding: { ...prev.branding, favicon_url: null } }
                  : prev,
              )
            }
          />
        </TabsContent>

        <TabsContent value="text" className="space-y-4">
          <Field label="Company Name">
            <Input
              value={state.branding.title_text ?? ""}
              onChange={(e) =>
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        branding: { ...prev.branding, title_text: e.target.value },
                      }
                    : prev,
                )
              }
              placeholder={organizationName}
            />
          </Field>
          <Field label="Footer Text">
            <Input
              value={state.branding.footer_text ?? ""}
              onChange={(e) =>
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        branding: { ...prev.branding, footer_text: e.target.value },
                      }
                    : prev,
                )
              }
              placeholder={`© ${new Date().getFullYear()} ${companyName}. All rights reserved.`}
            />
          </Field>
          <Field label="Company Mobile Number">
            <Input
              value={state.branding.company_mobile ?? ""}
              onChange={(e) =>
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        branding: {
                          ...prev.branding,
                          company_mobile: e.target.value,
                        },
                      }
                    : prev,
                )
              }
              placeholder="+123 456 7890"
            />
          </Field>
          <Field label="Company Address">
            <Textarea
              rows={3}
              value={state.branding.company_address ?? ""}
              onChange={(e) =>
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        branding: {
                          ...prev.branding,
                          company_address: e.target.value,
                        },
                      }
                    : prev,
                )
              }
              placeholder="Enter company address"
            />
          </Field>
        </TabsContent>

        <TabsContent value="theme" className="space-y-5">
          <Field label="Theme Color">
            <div className="grid grid-cols-6 gap-2">
              {THEME_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className="h-8 rounded-md border"
                  style={{ backgroundColor: color }}
                  onClick={() =>
                    setState((prev) =>
                      prev
                        ? {
                            ...prev,
                            branding: { ...prev.branding, theme_color: color },
                          }
                        : prev,
                    )
                  }
                />
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div
                className="h-10 w-10 rounded-md border"
                style={{
                  backgroundColor: isValidHexColor(
                    state.branding.theme_color ?? "",
                  )
                    ? state.branding.theme_color ?? "#686FB1"
                    : "#686FB1",
                }}
              />
              <Input
                value={state.branding.theme_color ?? ""}
                onChange={(e) =>
                  setState((prev) =>
                    prev
                      ? {
                          ...prev,
                          branding: {
                            ...prev.branding,
                            theme_color: e.target.value,
                          },
                        }
                      : prev,
                  )
                }
              />
            </div>
          </Field>

          <Field label="Sidebar Variant">
            <ChoiceRow
              options={["inset", "floating", "minimal"]}
              value={state.ui.sidebar_variant}
              onChange={(value) =>
                setState((prev) =>
                  prev ? { ...prev, ui: { ...prev.ui, sidebar_variant: value } } : prev,
                )
              }
            />
          </Field>

          <Field label="Sidebar Style">
            <ChoiceRow
              options={["plain", "colored", "gradient"]}
              value={state.ui.sidebar_style}
              onChange={(value) =>
                setState((prev) =>
                  prev ? { ...prev, ui: { ...prev.ui, sidebar_style: value } } : prev,
                )
              }
            />
          </Field>

          <Field label="Density">
            <ChoiceRow
              options={["compact", "comfortable", "spacious"]}
              value={state.ui.density}
              onChange={(value) =>
                setState((prev) =>
                  prev ? { ...prev, ui: { ...prev.ui, density: value } } : prev,
                )
              }
            />
          </Field>

          <Field label="Start Screen">
            <ChoiceRow
              options={["dashboard", "requests", "templates", "analytics"]}
              value={state.ui.start_screen}
              onChange={(value) =>
                setState((prev) =>
                  prev ? { ...prev, ui: { ...prev.ui, start_screen: value } } : prev,
                )
              }
            />
          </Field>
        </TabsContent>

        <TabsContent value="email" className="space-y-4">
          <p className="text-muted-foreground text-sm">
            Choose which invitation email is sent to clients. The preview below
            uses sample checklist content; real emails use each request&apos;s
            applicant name, documents, and due date.
          </p>
          <ChoiceRow
            options={["classic", "modern", "regular"]}
            value={state.email.invitation_template}
            onChange={(value) =>
              setState((prev) =>
                prev
                  ? {
                      ...prev,
                      email: { ...prev.email, invitation_template: value },
                    }
                  : prev,
              )
            }
          />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="size-4" />
                {state.email.invitation_template === "modern"
                  ? "Preview — modern (indigo CTA; no document list—details in portal)"
                  : state.email.invitation_template === "regular"
                    ? "Preview — regular (bullet list, blue CTA; simple layout)"
                    : "Preview — classic (table list, dark CTA)"}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 sm:px-6 sm:pt-0 sm:pb-6">
              <InvitationEmailPreviewFramed
                variant={state.email.invitation_template}
                organizationName={companyName}
                templateName={DEFAULT_TEMPLATE_NAME}
                className="border-0 shadow-none sm:shadow-sm"
              />
              <p className="text-muted-foreground px-4 pb-4 text-xs sm:px-6 sm:pb-0 sm:pt-2">
                Classic: full table, document count, Questions box, dark CTA.
                Modern: indigo CTA; document list not shown in email. Regular: short
                intro, document names as bullets only, blue CTA, no count line —
                matching the real templates in the product.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sms" className="space-y-4">
          <p className="text-muted-foreground text-sm">
            When “SMS on request sent” is enabled in your deployment, applicants
            with a phone number receive a text with the same secure portal link as
            the email. Shorter copy uses fewer text segments; detailed includes your
            organisation and checklist name.{" "}
            <Link
              href="/settings/channels"
              className="text-primary font-medium underline-offset-2 hover:underline"
            >
              Open Channels
            </Link>{" "}
            to connect an SMS provider.
          </p>
          <ChoiceRow
            options={["short", "standard", "detailed"] as const}
            value={state.sms.invitation_template}
            onChange={(value) =>
              setState((prev) =>
                prev
                  ? { ...prev, sms: { ...prev.sms, invitation_template: value } }
                  : prev,
              )
            }
          />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquare className="size-4" />
                {state.sms.invitation_template === "short"
                  ? "Preview — short (name + link; minimal segments)"
                  : state.sms.invitation_template === "detailed"
                    ? "Preview — detailed (org and checklist; longer)"
                    : "Preview — standard (default wording)"}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 sm:px-6">
              <div className="bg-muted/50 flex items-start justify-center rounded-2xl border p-4 sm:p-6">
                <p className="max-w-sm rounded-2xl rounded-tl-sm bg-zinc-800 px-3 py-2 text-[13px] leading-relaxed break-words whitespace-pre-wrap text-zinc-50 sm:text-sm">
                  {buildInvitationSmsBody(
                    state.sms.invitation_template,
                    "Rohit",
                    companyName,
                    DEFAULT_TEMPLATE_NAME,
                    "https://app.example.com/portal/…",
                  )}
                </p>
              </div>
              <p className="text-muted-foreground mt-3 text-xs">
                Short: first name only, link focus. Standard: one sentence plus link.
                Detailed: organisation, checklist name, and link. Actual messages
                use the applicant, request, and your saved company name.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
        </>
        ) : null}

        {isChannelsSection ? (
        <TabsContent value="channels" className="space-y-4">
          <p className="text-muted-foreground text-sm text-pretty">
            Connect your SMS stack for portal OTPs, invitations, and reminders. Outbound
            calls still use Twilio Programmable Voice when a Twilio project is linked.
            WhatsApp Business is on the roadmap. Remember to press{" "}
            <span className="text-foreground font-medium">Save changes</span> at the top
            after editing credentials.
          </p>

          {state ? (
            <div className="space-y-4">
              <ChannelRow
                title="Call"
                icon={PhoneCall}
                description="Use Programmable Voice with the same Twilio sub-account you connect for SMS. Enable voice on a number in the Twilio console; outbound calling from SmartDocs will use this project once wired."
                badge={
                  state.integrations?.twilio?.is_configured ? (
                    <Badge variant="secondary">Connected</Badge>
                  ) : (
                    <Badge variant="outline">Not connected</Badge>
                  )
                }
                footer={
                  <a
                    className="text-primary inline-flex items-center gap-1.5 text-sm font-medium"
                    href="https://console.twilio.com"
                    rel="noreferrer"
                    target="_blank"
                  >
                    Open Twilio console
                    <ChevronRight className="size-4 opacity-50" aria-hidden />
                  </a>
                }
              />
              <ChannelRow
                title="WhatsApp"
                icon={MessageCircle}
                iconClassName="text-[#25D366]"
                description="WhatsApp Business via Twilio is on our roadmap. You will connect your Meta / sandbox sender in this section using the same Twilio project as SMS, similar to other messaging platforms."
                badge={<Badge variant="outline">Coming soon</Badge>}
                footer={
                  <a
                    className="text-primary inline-flex items-center gap-1.5 text-sm font-medium"
                    href="https://www.twilio.com/docs/whatsapp"
                    rel="noreferrer"
                    target="_blank"
                  >
                    Twilio WhatsApp overview
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                }
              />
              <Card>
                <CardHeader>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="bg-muted/80 text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
                        <MessageSquare className="size-5" aria-hidden />
                      </div>
                      <div>
                        <CardTitle className="text-base">SMS</CardTitle>
                        <p className="text-muted-foreground mt-1 text-sm text-pretty">
                          One outbound SMS profile per org (Twilio, ClickSend, Telnyx, Plivo, Vonage,
                          MessageBird, or Sinch). The deployment can still fall back to
                          platform <code className="text-foreground/90">TWILIO_*</code> /{" "}
                          <code className="text-foreground/90">SMARTDOCS_SMS_DRIVER</code> when
                          org keys are not set.
                        </p>
                      </div>
                    </div>
                    {state.integrations?.messaging?.is_configured ? (
                      <Badge variant="secondary" className="w-fit shrink-0">
                        Connected
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="w-fit shrink-0">
                        Not connected
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <SmsProviderConnectionBlock
                    state={state}
                    setState={setState}
                    messagingSecretInput={messagingSecretInput}
                    setMessagingSecretInput={setMessagingSecretInput}
                    clearMessaging={clearMessaging}
                    setClearMessaging={setClearMessaging}
                    verifyLoading={verifyLoading}
                    onTest={() => void onTestSms()}
                  />
                </CardContent>
              </Card>
            </div>
          ) : null}
        </TabsContent>
        ) : null}
      </Tabs>

      {!isChannelsSection ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Applicant portal · deadlines</CardTitle>
            <CardDescription>
              Applies to every document request in your organization. Brokers can still set an optional
              due date when they create a request.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <Label htmlFor="allow-late-uploads">Allow uploads after due date</Label>
                <p className="text-muted-foreground text-sm">
                  When this is off, clients cannot upload files or mark documents unavailable once the
                  due date has passed.
                </p>
              </div>
              <Switch
                id="allow-late-uploads"
                checked={state.documents?.allow_portal_upload_after_due_at ?? false}
                onCheckedChange={(checked) =>
                  setState((prev) =>
                    prev
                      ? {
                          ...prev,
                          documents: {
                            ...(prev.documents ?? {}),
                            allow_portal_upload_after_due_at: checked,
                          },
                        }
                      : prev,
                  )
                }
              />
            </div>
            <p className="text-muted-foreground text-xs">
              Dashboard &quot;at risk&quot; lists open requests whose due date is in the past.
              Without a due date on a request, nothing appears there.
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function ChannelRow({
  title,
  icon: Icon,
  description,
  badge,
  footer,
  iconClassName,
}: {
  title: string;
  icon: LucideIcon;
  description: string;
  badge: React.ReactNode;
  footer: React.ReactNode;
  iconClassName?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div
            className={cn(
              "bg-muted/80 text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg",
              iconClassName,
            )}
          >
            <Icon className="size-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              <CardTitle className="text-base">{title}</CardTitle>
              <div className="shrink-0">{badge}</div>
            </div>
            <p className="text-muted-foreground mt-2 text-sm text-pretty leading-relaxed">
              {description}
            </p>
            {footer ? <div className="mt-3">{footer}</div> : null}
          </div>
        </div>
        <ChevronRight
          className="text-muted-foreground mt-0.5 size-5 shrink-0 opacity-30 sm:opacity-50"
          aria-hidden
        />
      </CardHeader>
    </Card>
  );
}

const SMS_DRIVERS: { value: MessagingDriver; label: string }[] = [
  { value: "twilio", label: "Twilio" },
  { value: "clicksend", label: "ClickSend" },
  { value: "telnyx", label: "Telnyx" },
  { value: "plivo", label: "Plivo" },
  { value: "vonage", label: "Vonage (Nexmo)" },
  { value: "messagebird", label: "MessageBird (Bird)" },
  { value: "sinch", label: "Sinch SMS" },
];

const SECRET_LABEL: Record<MessagingDriver, string> = {
  twilio: "Auth token",
  clicksend: "API key",
  telnyx: "API key (Bearer)",
  plivo: "Auth token / secret",
  vonage: "API secret",
  messagebird: "Access key",
  sinch: "API token (service plan)",
};

function SmsProviderConnectionBlock({
  state,
  setState,
  messagingSecretInput,
  setMessagingSecretInput,
  clearMessaging,
  setClearMessaging,
  verifyLoading,
  onTest,
}: {
  state: FormState;
  setState: React.Dispatch<React.SetStateAction<FormState | null>>;
  messagingSecretInput: string;
  setMessagingSecretInput: (v: string) => void;
  clearMessaging: boolean;
  setClearMessaging: (v: boolean) => void;
  verifyLoading: boolean;
  onTest: () => void;
}) {
  const d = (state.integrations?.messaging?.driver as MessagingDriver) || "twilio";
  const m = state.integrations?.messaging;
  const isCfg = m?.is_configured ?? false;
  const doc = SMS_DOCS[d] ?? SMS_DOCS.twilio;
  const con = SMS_CONSOLES[d];

  function onDriver(v: string) {
    if (!SMS_DRIVERS.some((x) => x.value === v)) return;
    setMessagingSecretInput("");
    setClearMessaging(false);
    setState((prev) => {
      if (!prev) return prev;
      const me = prev.integrations?.messaging;
      return {
        ...prev,
        integrations: {
          ...prev.integrations!,
          messaging: { ...(me ?? ({} as NonNullable<FormState["integrations"]>["messaging"])), driver: v as MessagingDriver },
        },
      };
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="sms-driver">SMS provider</Label>
        <Select value={d} onValueChange={onDriver}>
          <SelectTrigger id="sms-driver" className="w-full max-w-md">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SMS_DRIVERS.map((x) => (
              <SelectItem key={x.value} value={x.value}>
                {x.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {d === "twilio" ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="twilio-sid">Account SID</Label>
            <Input
              id="twilio-sid"
              className="font-mono text-sm"
              placeholder="AC…"
              autoComplete="off"
              value={m?.twilio?.account_sid ?? ""}
              onChange={(e) => {
                const t = e.target.value;
                setState((p) => {
                  if (!p) return p;
                  const t2 = p.integrations!.twilio!;
                  return {
                    ...p,
                    integrations: {
                      ...p.integrations!,
                      twilio: { ...t2, account_sid: t },
                      messaging: { ...m!, twilio: { ...m?.twilio, account_sid: t, from_number: m?.twilio?.from_number ?? t2.from_number } },
                    },
                  };
                });
              }}
            />
          </div>
        </div>
      ) : null}
      {d === "clicksend" ? (
        <div className="space-y-2">
          <Label htmlFor="clicksend-username">Username</Label>
          <Input
            id="clicksend-username"
            className="font-mono text-sm"
            value={m?.clicksend?.username ?? ""}
            onChange={(e) =>
              setState((p) =>
                p
                  ? {
                      ...p,
                      integrations: {
                        ...p.integrations!,
                        messaging: {
                          ...m!,
                          clicksend: { ...m?.clicksend, username: e.target.value, from_number: m?.clicksend?.from_number },
                        },
                      },
                    }
                  : p,
              )
            }
          />
        </div>
      ) : null}
      {d === "telnyx" ? (
        <div className="space-y-2">
          <Label htmlFor="telnyx-mp">Messaging profile (optional)</Label>
          <Input
            id="telnyx-mp"
            className="font-mono text-sm"
            value={m?.telnyx?.messaging_profile_id ?? ""}
            onChange={(e) =>
              setState((p) =>
                p
                  ? {
                      ...p,
                      integrations: {
                        ...p.integrations!,
                        messaging: {
                          ...m!,
                          telnyx: { ...m?.telnyx, messaging_profile_id: e.target.value, from_number: m?.telnyx?.from_number },
                        },
                      },
                    }
                  : p,
              )
            }
          />
        </div>
      ) : null}
      {d === "plivo" ? (
        <div className="space-y-2">
          <Label htmlFor="plivo-authid">Auth ID (account)</Label>
          <Input
            id="plivo-authid"
            className="font-mono text-sm"
            value={m?.plivo?.auth_id ?? ""}
            onChange={(e) =>
              setState((p) =>
                p
                  ? {
                      ...p,
                      integrations: {
                        ...p.integrations!,
                        messaging: {
                          ...m!,
                          plivo: { ...m?.plivo, auth_id: e.target.value, from_number: m?.plivo?.from_number },
                        },
                      },
                    }
                  : p,
              )
            }
          />
        </div>
      ) : null}
      {d === "vonage" ? (
        <div className="space-y-2">
          <Label htmlFor="vonage-key">API key</Label>
          <Input
            id="vonage-key"
            className="font-mono text-sm"
            value={m?.vonage?.api_key ?? ""}
            onChange={(e) =>
              setState((p) =>
                p
                  ? {
                      ...p,
                      integrations: {
                        ...p.integrations!,
                        messaging: { ...m!, vonage: { ...m?.vonage, api_key: e.target.value, from_number: m?.vonage?.from_number } },
                      },
                    }
                  : p,
              )
            }
          />
        </div>
      ) : null}
      {d === "sinch" ? (
        <div className="space-y-2">
          <div className="space-y-2">
            <Label htmlFor="sinch-plan">Service plan ID</Label>
            <Input
              id="sinch-plan"
              className="font-mono text-sm"
              value={m?.sinch?.service_plan_id ?? ""}
              onChange={(e) =>
                setState((p) =>
                  p
                    ? {
                        ...p,
                        integrations: {
                          ...p.integrations!,
                          messaging: { ...m!, sinch: { ...m?.sinch, service_plan_id: e.target.value, from_number: m?.sinch?.from_number, api_host: m?.sinch?.api_host } },
                        },
                      }
                    : p,
                )
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sinch-host">Sinch API host</Label>
            <Input
              id="sinch-host"
              className="font-mono text-sm"
              placeholder="us.sms.api.sinch.com"
              value={m?.sinch?.api_host ?? "us.sms.api.sinch.com"}
              onChange={(e) =>
                setState((p) =>
                  p
                    ? {
                        ...p,
                        integrations: {
                          ...p.integrations!,
                          messaging: { ...m!, sinch: { ...m?.sinch, api_host: e.target.value, from_number: m?.sinch?.from_number, service_plan_id: m?.sinch?.service_plan_id } },
                        },
                      }
                    : p,
                )
              }
            />
          </div>
        </div>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="sms-from">From number (E.164)</Label>
        <Input
          id="sms-from"
          className="font-mono text-sm"
          placeholder="+1…"
          value={
            d === "twilio"
              ? (m?.twilio?.from_number ?? "")
              : d === "clicksend"
                ? (m?.clicksend?.from_number ?? "")
              : d === "telnyx"
                ? (m?.telnyx?.from_number ?? "")
                : d === "plivo"
                  ? (m?.plivo?.from_number ?? "")
                  : d === "vonage"
                    ? (m?.vonage?.from_number ?? "")
                    : d === "messagebird"
                      ? (m?.messagebird?.from_number ?? "")
                      : (m?.sinch?.from_number ?? "")
          }
          onChange={(e) => {
            const t = e.target.value;
            setState((p) => {
              if (!p) return p;
              const b = p.integrations?.messaging;
              if (d === "twilio")
                return {
                  ...p,
                  integrations: {
                    ...p.integrations!,
                    twilio: { ...p.integrations!.twilio!, from_number: t, account_sid: b?.twilio?.account_sid || p.integrations?.twilio?.account_sid, is_configured: p.integrations?.twilio?.is_configured! },
                    messaging: { ...b!, twilio: { ...b?.twilio, from_number: t, account_sid: b?.twilio?.account_sid } },
                  },
                };
              if (d === "clicksend")
                return { ...p, integrations: { ...p.integrations!, messaging: { ...b!, clicksend: { ...b?.clicksend, from_number: t, username: b?.clicksend?.username } } } };
              if (d === "telnyx")
                return { ...p, integrations: { ...p.integrations!, messaging: { ...b!, telnyx: { ...b?.telnyx, from_number: t, messaging_profile_id: b?.telnyx?.messaging_profile_id } } } };
              if (d === "plivo")
                return { ...p, integrations: { ...p.integrations!, messaging: { ...b!, plivo: { ...b?.plivo, from_number: t, auth_id: b?.plivo?.auth_id } } } };
              if (d === "vonage")
                return { ...p, integrations: { ...p.integrations!, messaging: { ...b!, vonage: { ...b?.vonage, from_number: t, api_key: b?.vonage?.api_key } } } };
              if (d === "messagebird")
                return { ...p, integrations: { ...p.integrations!, messaging: { ...b!, messagebird: { from_number: t } } } };
              return { ...p, integrations: { ...p.integrations!, messaging: { ...b!, sinch: { ...b?.sinch, from_number: t, service_plan_id: b?.sinch?.service_plan_id, api_host: b?.sinch?.api_host } } } };
            });
          }}
        />
        <p className="text-muted-foreground text-xs">Sender in international format, including the leading +.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="sms-secret">{SECRET_LABEL[d]}</Label>
        <Input
          id="sms-secret"
          type="password"
          autoComplete="new-password"
          className="font-mono text-sm"
          placeholder={isCfg ? "New value, or leave blank to keep saved" : "Required to save and test"}
          value={messagingSecretInput}
          onChange={(e) => {
            setMessagingSecretInput(e.target.value);
            if (e.target.value.trim() !== "") setClearMessaging(false);
          }}
        />
      </div>
      {clearMessaging ? (
        <p className="text-destructive text-sm">Saved secret will be removed when you press Save changes.</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" disabled={verifyLoading} onClick={onTest}>
          {verifyLoading ? <Loader2 className="size-4 animate-spin" /> : null}
          Test connection
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!isCfg}
          onClick={() => {
            setClearMessaging(true);
            setMessagingSecretInput("");
            toast.message("Secret will be cleared on Save. Click Save changes to confirm.");
          }}
        >
          Disconnect
        </Button>
        <a
          className="text-primary inline-flex items-center gap-1 text-sm font-medium"
          href={doc}
          rel="noreferrer"
          target="_blank"
        >
          API docs
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
        {con ? (
          <a
            className="text-primary inline-flex items-center gap-1 text-sm font-medium"
            href={con}
            rel="noreferrer"
            target="_blank"
          >
            Open console
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </div>
  );
}

function ChoiceRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      className={
        options.length === 2
          ? "grid max-w-md grid-cols-2 gap-2"
          : "grid grid-cols-3 gap-2"
      }
    >
      {options.map((item) => (
        <Button
          key={item}
          type="button"
          variant={value === item ? "default" : "outline"}
          onClick={() => onChange(item)}
          className="capitalize"
        >
          {item}
        </Button>
      ))}
    </div>
  );
}

function ImageField({
  label,
  value,
  onChange,
  onClear,
}: {
  label: string;
  value: string | null;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}) {
  const inputId = React.useId();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{label}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <label
          htmlFor={inputId}
          className="bg-muted/40 hover:bg-muted/60 group relative flex h-28 cursor-pointer items-center justify-center rounded-md border border-dashed transition-colors"
        >
          {value ? (
            <>
              <img
                src={value}
                alt={`${label} preview`}
                className="max-h-24 max-w-full object-contain"
              />
              <div className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
                <ImagePlus className="size-3.5" />
                Change image
              </div>
            </>
          ) : (
            <div className="text-muted-foreground flex flex-col items-center gap-1 text-xs">
              <ImagePlus className="size-5" />
              <span className="font-medium">Click to upload image</span>
              <span>No image selected</span>
            </div>
          )}
        </label>
        <div className="flex items-center gap-2">
          <Input
            id={inputId}
            type="file"
            accept="image/*"
            onChange={onChange}
            className="cursor-pointer"
          />
          <Button variant="outline" type="button" onClick={onClear}>
            <Upload className="size-4" />
            Clear
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

