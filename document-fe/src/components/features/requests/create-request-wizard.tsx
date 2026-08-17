"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2 } from "lucide-react";
import { FormProvider, useForm, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateRequest } from "@/hooks/use-requests";
import { ApiError } from "@/lib/api/errors";
import { applyApiValidation } from "@/lib/api/form-errors";
import { http } from "@/lib/api/http";
import {
  createRequestInputSchema,
  type CreateRequestInput,
  type DocumentRequest,
} from "@/lib/api/schemas/requests";
import type { Template } from "@/lib/api/schemas/templates";
import { useTemplates } from "@/hooks/use-templates";

import { WizardStepApplicant } from "./wizard-step-applicant";
import { WizardStepDocuments } from "./wizard-step-documents";
import { WizardStepReview } from "./wizard-step-review";

type WizardStep = "template" | "applicant" | "documents" | "review";

const STEPS: Array<{ value: WizardStep; title: string; description: string }> = [
  { value: "template", title: "Template", description: "Start from a template or go manual." },
  { value: "applicant", title: "Applicant", description: "Who is providing these documents?" },
  { value: "documents", title: "Documents", description: "Confirm the list to request." },
  { value: "review", title: "Review", description: "Double check and create." },
];

/** Default deadline shown on Review — user must pick a valid future datetime before sending. */
function defaultDueAtIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  d.setHours(17, 0, 0, 0);
  return d.toISOString();
}

/**
 * Multi-step wizard for creating a new document request.
 *
 * Single RHF instance spans all steps so validation bubbles naturally and the
 * "create" mutation just submits the current form state. We intentionally keep
 * each step as a presentational component — navigation and validation live
 * here so we can wire "Next" to `trigger(step-fields)`.
 */
export function CreateRequestWizard() {
  const router = useRouter();
  const templates = useTemplates();
  const create = useCreateRequest();

  const form = useForm<CreateRequestInput>({
    resolver: zodResolver(createRequestInputSchema),
    mode: "onBlur",
    defaultValues: {
      template_uuid: undefined,
      due_at: defaultDueAtIso(),
      allow_portal_upload_after_due_at: true,
      primary_applicant: {
        name: "",
        email: "",
        phone: "",
        loan_scenario: "",
        notes: "",
      },
      has_secondary_applicant: false,
      secondary_applicant: { name: "", email: "", phone: "" },
      documents: [],
    },
  });

  const [step, setStep] = React.useState<WizardStep>("template");
  const [sendDialogOpen, setSendDialogOpen] = React.useState(false);
  const [confirmSendNow, setConfirmSendNow] = React.useState(false);
  const [channels, setChannels] = React.useState<Array<"email" | "sms">>(["email"]);
  const [days, setDays] = React.useState<number[]>([3, 7, 10]);
  const [escalationDays, setEscalationDays] = React.useState<number | "">(14);
  const [escalationRecipient, setEscalationRecipient] = React.useState<"request_owner" | "admin">(
    "request_owner",
  );
  const [sendNowPending, setSendNowPending] = React.useState(false);
  const templateId = form.watch("template_uuid");
  const hasSecondaryApplicant = form.watch("has_secondary_applicant");

  // When a template is selected, snapshot its documents into the form
  // so the documents step can render + tweak them before submit.
  React.useEffect(() => {
    if (!templateId) {
      form.setValue("documents", []);
      return;
    }
    const t = templates.data?.find((candidate) => candidate.id === templateId);
    if (!t) return;
    const docs = (t.documents ?? [])
      .filter((d) => hasSecondaryApplicant || d.applies_to_primary)
      .map((d) => ({
        name: d.name,
        category: d.category ?? "",
        description: d.description ?? "",
        is_required: d.is_required,
        applies_to_primary: d.applies_to_primary ?? true,
        applies_to_secondary: hasSecondaryApplicant ? (d.applies_to_secondary ?? false) : false,
        accepted_formats: d.accepted_formats ?? ["pdf", "jpg", "png", "docx", "xlsx"],
        max_size_mb: d.max_size_mb,
        ...(d.document_library_item_id
          ? { document_library_item_uuid: d.document_library_item_id }
          : {}),
      }));
    form.setValue("documents", docs);
  }, [templateId, templates.data, form, hasSecondaryApplicant]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const payload: CreateRequestInput = {
        ...values,
        primary_applicant: {
          ...values.primary_applicant,
          email: values.primary_applicant.email?.trim() || undefined,
          phone: values.primary_applicant.phone?.trim() || undefined,
        },
      };
      if (!values.has_secondary_applicant) {
        delete payload.secondary_applicant;
      }
      const created = await create.mutateAsync(payload);
      toast.success("Request created");
      router.push(`/requests/${created.id}`);
    } catch (error) {
      if (error instanceof ApiError) {
        applyApiValidation(error, form.setError);
        toast.error(error.message);
        return;
      }
      toast.error("Could not create the request.");
    }
  });

  const toggleChannel = (channel: "email" | "sms", enabled: boolean) => {
    const next = enabled
      ? Array.from(new Set([...channels, channel]))
      : channels.filter((c) => c !== channel);
    setChannels((next.length > 0 ? next : ["email"]) as Array<"email" | "sms">);
  };

  const setDayAt = (index: number, value: string) => {
    const parsed = Number.parseInt(value, 10);
    setDays((prev) =>
      prev.map((day, i) => (i === index ? (Number.isFinite(parsed) ? parsed : 0) : day)),
    );
  };

  const addDay = () => setDays((prev) => [...prev, 0]);
  const removeDay = (index: number) =>
    setDays((prev) => prev.filter((_, i) => i !== index));

  const sendNow = form.handleSubmit(async (values) => {
    setSendNowPending(true);
    try {
      const payload: CreateRequestInput = {
        ...values,
        primary_applicant: {
          ...values.primary_applicant,
          email: values.primary_applicant.email?.trim() || undefined,
          phone: values.primary_applicant.phone?.trim() || undefined,
        },
      };
      if (!values.has_secondary_applicant) {
        delete payload.secondary_applicant;
      }

      const created = await create.mutateAsync(payload);
      const parsedDays = days.filter((n) => Number.isFinite(n) && n >= 1 && n <= 90);
      await http<DocumentRequest>(`/api/requests/${created.id}/reminders`, {
        method: "PATCH",
        body: {
          reminder_schedule_override: parsedDays.length > 0 ? parsedDays : null,
          reminder_channels_override: channels,
          escalation_after_days_override:
            typeof escalationDays === "number" && escalationDays >= 1 ? escalationDays : null,
          escalation_recipient_override: escalationRecipient,
        },
      });
      await http<DocumentRequest>(`/api/requests/${created.id}/transition`, {
        method: "POST",
        body: { target: "sent", confirm_send: true },
      });

      toast.success("Request sent to client");
      setSendDialogOpen(false);
      setConfirmSendNow(false);
      router.push(`/requests/${created.id}`);
    } catch (error) {
      if (error instanceof ApiError) {
        applyApiValidation(error, form.setError);
        toast.error(error.message);
        return;
      }
      toast.error("Could not send the request.");
    } finally {
      setSendNowPending(false);
    }
  });

  const goNext = async () => {
    const order: WizardStep[] = ["template", "applicant", "documents", "review"];
    const index = order.indexOf(step);
    const nextStep = order[index + 1];
    if (!nextStep) return;

    const fieldsPerStep: Record<WizardStep, Parameters<typeof form.trigger>[0]> = {
      template: [],
      applicant: ["primary_applicant.name", "primary_applicant.email"],
      documents: ["documents"],
      review: [],
    };
    const valid = await form.trigger(fieldsPerStep[step]);
    if (!valid) return;
    setStep(nextStep);
  };

  const goBack = () => {
    const order: WizardStep[] = ["template", "applicant", "documents", "review"];
    const index = order.indexOf(step);
    const prev = order[index - 1];
    if (prev) setStep(prev);
  };

  // FormProvider from react-hook-form is required: FormLabel/FormField in
  // @/components/ui/form call useFormContext() via useFormField().
  return (
    <FormProvider {...form}>
      <div className="space-y-6">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href="/requests">
              <ArrowLeft aria-hidden />
              Back to requests
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">New request</h1>
        </div>

        <ol
          aria-label="Progress"
          className="grid gap-2 rounded-md border p-3 sm:grid-cols-4"
        >
          {STEPS.map((s, index) => {
            const isActive = s.value === step;
            const isDone = STEPS.findIndex((x) => x.value === step) > index;
            return (
              <li
                key={s.value}
                aria-current={isActive ? "step" : undefined}
                className={`flex items-start gap-2 rounded-md p-2 text-xs sm:text-sm ${
                  isActive ? "bg-primary/5" : ""
                }`}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium ${
                    isDone
                      ? "bg-primary text-primary-foreground"
                      : isActive
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-medium">{s.title}</p>
                  <p className="text-muted-foreground text-xs">{s.description}</p>
                </div>
              </li>
            );
          })}
        </ol>

        <form onSubmit={onSubmit} className="space-y-6" noValidate>
          {step === "template" ? (
            <WizardStepTemplate form={form} templates={templates.data ?? []} />
          ) : null}
          {step === "applicant" ? <WizardStepApplicant form={form} /> : null}
          {step === "documents" ? <WizardStepDocuments form={form} /> : null}
          {step === "review" ? (
            <WizardStepReview form={form} templates={templates.data ?? []} />
          ) : null}

          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={goBack}
              disabled={step === "template"}
            >
              Back
            </Button>
            {step === "review" ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  onClick={() => setSendDialogOpen(true)}
                  disabled={form.formState.isSubmitting || create.isPending || sendNowPending}
                >
                  Send request to client
                </Button>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={form.formState.isSubmitting || create.isPending || sendNowPending}
                >
                  {create.isPending ? (
                    <Loader2 aria-hidden className="animate-spin" />
                  ) : null}
                  Save as draft
                </Button>
              </div>
            ) : (
              <Button type="button" onClick={goNext}>
                Continue
              </Button>
            )}
          </div>
        </form>
      </div>

      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send request to client</DialogTitle>
            <DialogDescription>
              Confirm send and set reminder channels/timing for this request.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-medium">Reminder channels</p>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={channels.includes("email")}
                    onCheckedChange={(v) => toggleChannel("email", Boolean(v))}
                  />
                  Email
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={channels.includes("sms")}
                    onCheckedChange={(v) => toggleChannel("sms", Boolean(v))}
                  />
                  SMS
                </label>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-medium">Reminder days after send</p>
                <Button size="sm" type="button" variant="outline" onClick={addDay}>
                  Add day
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {days.map((day, index) => (
                  <div key={`${index}-${day}`} className="flex items-center gap-1">
                    <Input
                      type="number"
                      min={1}
                      max={90}
                      value={day > 0 ? String(day) : ""}
                      onChange={(event) => setDayAt(index, event.target.value)}
                      placeholder="Day"
                      className="h-9 w-20"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeDay(index)}
                      disabled={days.length <= 1}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-xs font-medium">Escalate after days</p>
                <Input
                  type="number"
                  min={1}
                  max={180}
                  value={escalationDays}
                  onChange={(event) => {
                    const next = Number.parseInt(event.target.value, 10);
                    setEscalationDays(Number.isFinite(next) ? next : "");
                  }}
                  placeholder="e.g. 14"
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium">Escalation to</p>
                <Select
                  value={escalationRecipient}
                  onValueChange={(value) =>
                    setEscalationRecipient(value as "request_owner" | "admin")
                  }
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="request_owner">User who requested document</SelectItem>
                    <SelectItem value="admin">Admin email</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={confirmSendNow}
                onCheckedChange={(v) => setConfirmSendNow(Boolean(v))}
              />
              I confirm this request should be sent now.
            </label>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setSendDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!confirmSendNow || sendNowPending || create.isPending}
              onClick={() => void sendNow()}
            >
              {sendNowPending || create.isPending ? (
                <Loader2 aria-hidden className="animate-spin" />
              ) : null}
              Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </FormProvider>
  );
}

// Keep this small inline step here — it only needs access to `templates` and `form`.
function WizardStepTemplate({
  form,
  templates,
}: {
  form: UseFormReturn<CreateRequestInput>;
  templates: Template[];
}) {
  const value = form.watch("template_uuid");

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button
        type="button"
        onClick={() => form.setValue("template_uuid", undefined)}
        aria-pressed={!value}
        className={`rounded-md border p-4 text-left transition-colors ${
          !value ? "border-primary bg-primary/5" : "hover:bg-muted/50"
        }`}
      >
        <p className="font-medium">Start from scratch</p>
        <p className="text-muted-foreground mt-1 text-xs">
          Define documents manually on the next step.
        </p>
      </button>
      {templates
        .filter((t) => !t.archived_at)
        .map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => form.setValue("template_uuid", t.id)}
            aria-pressed={value === t.id}
            className={`rounded-md border p-4 text-left transition-colors ${
              value === t.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"
            }`}
          >
            <p className="font-medium">{t.name}</p>
            {t.description ? (
              <p className="text-muted-foreground mt-1 text-xs line-clamp-2">
                {t.description}
              </p>
            ) : null}
            <p className="text-muted-foreground mt-2 text-xs">
              {(t.documents ?? []).length} documents
            </p>
          </button>
        ))}
    </div>
  );
}
