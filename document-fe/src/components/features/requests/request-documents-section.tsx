"use client";

import * as React from "react";
import {
  CalendarClock,
  Check,
  ChevronRight,
  CirclePlus,
  ExternalLink,
  Download,
  Loader2,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { DocumentUploadDialog } from "./document-upload-dialog";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  useAddRequestDocument,
  useReviewDocument,
  useUpdateRequestReminders,
} from "@/hooks/use-requests";
import { useTemplates } from "@/hooks/use-templates";
import { useDocumentCategories } from "@/hooks/use-document-categories";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";
import type {
  DocumentRequest,
  FileDownloadUrlResult,
  RequestDocument,
  DocumentMetadataExtraction,
} from "@/lib/api/schemas/requests";

type Props = {
  request: DocumentRequest;
  canReview: boolean;
  canRequestAdditional?: boolean;
  /** Open presigned R2 link (GET) — admin, broker, operations. */
  canViewFiles?: boolean;
};

type AdditionalDocDraft = {
  name: string;
  category: string;
  description: string;
  is_required: boolean;
  applies_to_primary: boolean;
  applies_to_secondary: boolean;
};

function emptyAdditionalDocDraft(hasSecondaryApplicant: boolean): AdditionalDocDraft {
  return {
    name: "",
    category: "",
    description: "",
    is_required: true,
    applies_to_primary: true,
    applies_to_secondary: hasSecondaryApplicant,
  };
}

export function RequestDocumentsSection({
  request,
  canReview,
  canRequestAdditional = false,
  canViewFiles = false,
}: Props) {
  const docs = React.useMemo(() => request.documents ?? [], [request.documents]);
  const total = Math.max(request.progress?.total ?? 0, 1);
  const submittedPct = request.progress
    ? Math.round((request.progress.submitted / total) * 100)
    : 0;
  const approvedPct = request.progress
    ? Math.round((request.progress.approved / total) * 100)
    : 0;

  const addDocument = useAddRequestDocument(request.id);
  const updateReminders = useUpdateRequestReminders(request.id);
  const templatesQuery = useTemplates();
  const categoriesQuery = useDocumentCategories({ status: "active" });
  const [addOpen, setAddOpen] = React.useState(false);
  const [step, setStep] = React.useState<"source" | "documents" | "review">(
    "source",
  );
  const [source, setSource] = React.useState<"scratch" | "template">("scratch");
  const [templateId, setTemplateId] = React.useState<string>("");
  const [docsDraft, setDocsDraft] = React.useState<AdditionalDocDraft[]>([
    emptyAdditionalDocDraft(Boolean(request.has_secondary_applicant)),
  ]);
  const [notifyChannels, setNotifyChannels] = React.useState<Array<"email" | "sms">>([
    "email",
    "sms",
  ]);
  const [notifyDate, setNotifyDate] = React.useState("");
  const [escalationDate, setEscalationDate] = React.useState("");
  const [escalationRecipient, setEscalationRecipient] = React.useState<
    "request_owner" | "admin"
  >("request_owner");
  const [submitPending, setSubmitPending] = React.useState(false);
  const hasSecondaryApplicant = Boolean(request.has_secondary_applicant);
  const existingDocumentNames = React.useMemo(
    () =>
      new Set(
        docs
          .map((d) => normalizeDocumentName(d.name))
          .filter((name): name is string => name.length > 0),
      ),
    [docs],
  );

  const scheduleBase = React.useMemo(() => {
    const sent = request.sent_at ? new Date(request.sent_at) : null;
    if (sent && Number.isFinite(sent.getTime())) return sent;
    return new Date();
  }, [request.sent_at]);

  const elapsedDays = React.useMemo(() => {
    const now = new Date();
    const diff = now.getTime() - scheduleBase.getTime();
    if (!Number.isFinite(diff) || diff <= 0) return 0;
    return Math.floor(diff / 86_400_000);
  }, [scheduleBase]);

  const currentReminderOffsets = React.useMemo(
    () => (request.effective_reminder_schedule ?? []).slice().sort((a, b) => a - b),
    [request.effective_reminder_schedule],
  );
  const activeReminderOffset = React.useMemo(
    () => currentReminderOffsets.find((offset) => offset > elapsedDays) ?? null,
    [currentReminderOffsets, elapsedDays],
  );
  const activeReminderDate = React.useMemo(() => {
    if (!activeReminderOffset) return null;
    const d = new Date(scheduleBase);
    d.setDate(d.getDate() + activeReminderOffset);
    return d;
  }, [activeReminderOffset, scheduleBase]);

  const activeEscalationOffset =
    typeof request.escalation_after_days_override === "number" &&
    request.escalation_after_days_override > elapsedDays
      ? request.escalation_after_days_override
      : null;
  const activeEscalationDate = React.useMemo(() => {
    if (!activeEscalationOffset) return null;
    const d = new Date(scheduleBase);
    d.setDate(d.getDate() + activeEscalationOffset);
    return d;
  }, [activeEscalationOffset, scheduleBase]);

  const buildTemplateDrafts = React.useCallback(
    (selectedTemplateId: string): AdditionalDocDraft[] => {
      const template = (templatesQuery.data ?? []).find((t) => t.id === selectedTemplateId);
      if (!template) return [];

      return (template.documents ?? [])
        .filter((d) => {
          if (!hasSecondaryApplicant && !d.applies_to_primary) return false;
          const normalizedName = normalizeDocumentName(d.name);
          return normalizedName.length > 0 && !existingDocumentNames.has(normalizedName);
        })
        .map<AdditionalDocDraft>((d) => ({
          name: d.name,
          category: d.category ?? "",
          description: d.description ?? "",
          is_required: d.is_required,
          applies_to_primary: d.applies_to_primary,
          applies_to_secondary: hasSecondaryApplicant ? d.applies_to_secondary : false,
        }));
    },
    [templatesQuery.data, hasSecondaryApplicant, existingDocumentNames],
  );

  const resetAdditionalWizard = React.useCallback(() => {
    setStep("source");
    setSource("scratch");
    setTemplateId("");
    setDocsDraft([emptyAdditionalDocDraft(hasSecondaryApplicant)]);
    setNotifyChannels(["email", "sms"]);
    setNotifyDate("");
    setEscalationDate("");
    setEscalationRecipient(
      request.escalation_recipient_override === "admin" ? "admin" : "request_owner",
    );
    setSubmitPending(false);
  }, [hasSecondaryApplicant, request.escalation_recipient_override]);

  const submitAdditionalDocument = async () => {
    if (docsDraft.length === 0) {
      toast.error("Add at least one document.");
      return;
    }
    for (const doc of docsDraft) {
      if (!doc.name.trim()) {
        toast.error("Every document needs a name.");
        return;
      }
      if (!doc.applies_to_primary && !doc.applies_to_secondary) {
        toast.error("Each document must apply to primary or co-applicant.");
        return;
      }
    }

    setSubmitPending(true);
    try {
      const reminderDateValue = notifyDate.trim();
      const escalationDateValue = escalationDate.trim();
      if (reminderDateValue || escalationDateValue) {
        const reminderOffsets = [...currentReminderOffsets];
        if (reminderDateValue) {
          const reminderAt = new Date(`${reminderDateValue}T09:00:00`);
          const reminderOffset = Math.ceil(
            (reminderAt.getTime() - scheduleBase.getTime()) / 86_400_000,
          );
          if (!Number.isFinite(reminderOffset) || reminderOffset < 1 || reminderOffset > 90) {
            toast.error(
              "Reminder date must be between 1 and 90 days from request sent date.",
            );
            setSubmitPending(false);
            return;
          }
          if (!reminderOffsets.includes(reminderOffset)) {
            reminderOffsets.push(reminderOffset);
          }
        }

        let escalationOffset: number | null | undefined =
          request.escalation_after_days_override ?? null;
        if (escalationDateValue) {
          const escalationAt = new Date(`${escalationDateValue}T09:00:00`);
          const nextOffset = Math.ceil(
            (escalationAt.getTime() - scheduleBase.getTime()) / 86_400_000,
          );
          if (!Number.isFinite(nextOffset) || nextOffset < 1 || nextOffset > 180) {
            toast.error(
              "Escalation date must be between 1 and 180 days from request sent date.",
            );
            setSubmitPending(false);
            return;
          }
          escalationOffset = nextOffset;
        }

        await updateReminders.mutateAsync({
          reminder_schedule_override:
            reminderOffsets.length > 0
              ? reminderOffsets.sort((a, b) => a - b)
              : null,
          reminder_channels_override: notifyChannels,
          escalation_after_days_override: escalationOffset ?? null,
          escalation_recipient_override: escalationOffset
            ? escalationRecipient
            : undefined,
        });
      }

      for (const doc of docsDraft) {
        await addDocument.mutateAsync({
          name: doc.name.trim(),
          category: doc.category.trim() || "",
          description: doc.description.trim() || "",
          is_required: doc.is_required,
          applies_to_primary: doc.applies_to_primary,
          applies_to_secondary: doc.applies_to_secondary,
          notify_channels: notifyChannels,
        });
      }
      toast.success(
        docsDraft.length === 1
          ? "Additional document requested and added to this client portal."
          : `${docsDraft.length} additional documents requested and added to this client portal.`,
      );
      setAddOpen(false);
      resetAdditionalWizard();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Could not request additional documents.",
      );
    } finally {
      setSubmitPending(false);
    }
  };

  return (
    <Card id="request-documents">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>Documents</CardTitle>
            <CardDescription>
              {request.progress
                ? `${request.progress.submitted}/${request.progress.total} submitted (${submittedPct}%) · ${request.progress.approved}/${request.progress.total} approved (${approvedPct}%)`
                : `${docs.length} documents`}
            </CardDescription>
          </div>
          {canRequestAdditional ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                resetAdditionalWizard();
                setAddOpen(true);
              }}
            >
              <CirclePlus aria-hidden className="size-4" />
              Request additional doc
            </Button>
          ) : null}
        </div>
        {request.progress ? (
          <div className="space-y-1">
            <div className="text-muted-foreground flex justify-end text-xs tabular-nums">
              Overall progress {request.progress.percent}%
            </div>
            <Progress value={request.progress.percent} />
          </div>
        ) : null}
      </CardHeader>
      <CardContent>
        {docs.length === 0 ? (
          <p className="text-muted-foreground rounded-md border border-dashed p-6 text-center text-sm">
            No documents on this request.
          </p>
        ) : (
          <ol className="space-y-3">
            {docs.map((doc) => (
              <DocumentRow
                key={doc.id}
                doc={doc}
                requestUuid={request.id}
                canReview={canReview}
                canViewFiles={canViewFiles}
              />
            ))}
          </ol>
        )}
      </CardContent>
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Request additional document</DialogTitle>
            <DialogDescription>
              Use the same request flow: choose template or scratch, confirm documents,
              then preview before sending to this client.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <ol className="grid gap-2 rounded-md border p-2 text-xs sm:grid-cols-3">
              {[
                { key: "source", label: "Template / Scratch" },
                { key: "documents", label: "Documents" },
                { key: "review", label: "Preview" },
              ].map((s, i) => (
                <li
                  key={s.key}
                  className={`rounded-md px-2 py-1 text-center ${
                    step === s.key
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-muted-foreground"
                  }`}
                >
                  {i + 1}. {s.label}
                </li>
              ))}
            </ol>

            {step === "source" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setSource("scratch");
                    setTemplateId("");
                    setDocsDraft([emptyAdditionalDocDraft(hasSecondaryApplicant)]);
                  }}
                  className={`rounded-md border p-3 text-left ${
                    source === "scratch" ? "border-primary bg-primary/5" : ""
                  }`}
                >
                  <p className="font-medium">Start from scratch</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Build additional documents manually.
                  </p>
                </button>
                <div className="rounded-md border p-3">
                  <p className="font-medium">Use template</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Pull only leftover docs from a template (already requested docs are skipped).
                  </p>
                  <select
                    value={templateId}
                    onChange={(e) => {
                      setSource("template");
                      setTemplateId(e.target.value);
                      setDocsDraft(buildTemplateDrafts(e.target.value));
                    }}
                    className="border-input mt-2 h-9 w-full rounded-md border px-3 text-sm"
                  >
                    <option value="">Choose template</option>
                    {(templatesQuery.data ?? [])
                      .filter((t) => !t.archived_at)
                      .map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            ) : null}

            {step === "documents" ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Additional documents to request
                  </p>
                  {source === "scratch" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setDocsDraft((prev) => [
                          ...prev,
                          emptyAdditionalDocDraft(hasSecondaryApplicant),
                        ])
                      }
                    >
                      <Plus className="size-4" aria-hidden />
                      Add document
                    </Button>
                  ) : (
                    <span className="text-muted-foreground text-xs">
                      Showing only leftover docs from selected template
                    </span>
                  )}
                </div>
                {source === "template" && docsDraft.length === 0 ? (
                  <p className="text-muted-foreground rounded-md border border-dashed p-3 text-sm">
                    All documents from this template are already in the request.
                  </p>
                ) : null}
                <div className="max-h-[42vh] space-y-2 overflow-y-auto pr-1">
                  {docsDraft.map((doc, index) => (
                    <div key={index} className="space-y-2 rounded-md border p-3">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input
                          value={doc.name}
                          onChange={(e) =>
                            setDocsDraft((prev) =>
                              prev.map((d, i) =>
                                i === index ? { ...d, name: e.target.value } : d,
                              ),
                            )
                          }
                          placeholder="Document name"
                        />
                        <select
                          value={doc.category}
                          onChange={(e) =>
                            setDocsDraft((prev) =>
                              prev.map((d, i) =>
                                i === index ? { ...d, category: e.target.value } : d,
                              ),
                            )
                          }
                          className="border-input h-9 w-full rounded-md border px-3 text-sm"
                        >
                          <option value="">No category</option>
                          {(categoriesQuery.data ?? []).map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Textarea
                        rows={2}
                        value={doc.description}
                        onChange={(e) =>
                          setDocsDraft((prev) =>
                            prev.map((d, i) =>
                              i === index
                                ? { ...d, description: e.target.value }
                                : d,
                            ),
                          )
                        }
                        placeholder="Tell client what exactly is needed"
                      />
                      <div className="flex flex-wrap items-center gap-4">
                        <label className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={doc.is_required}
                            onCheckedChange={(v) =>
                              setDocsDraft((prev) =>
                                prev.map((d, i) =>
                                  i === index
                                    ? { ...d, is_required: Boolean(v) }
                                    : d,
                                ),
                              )
                            }
                          />
                          Required
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={doc.applies_to_primary}
                            onCheckedChange={(v) =>
                              setDocsDraft((prev) =>
                                prev.map((d, i) =>
                                  i === index
                                    ? { ...d, applies_to_primary: Boolean(v) }
                                    : d,
                                ),
                              )
                            }
                          />
                          Primary
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={doc.applies_to_secondary}
                            disabled={!hasSecondaryApplicant}
                            onCheckedChange={(v) =>
                              setDocsDraft((prev) =>
                                prev.map((d, i) =>
                                  i === index
                                    ? { ...d, applies_to_secondary: Boolean(v) }
                                    : d,
                                ),
                              )
                            }
                          />
                          Co-applicant
                        </label>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="ml-auto"
                          onClick={() =>
                            setDocsDraft((prev) =>
                              prev.length > 1
                                ? prev.filter((_, i) => i !== index)
                                : prev,
                            )
                          }
                          disabled={docsDraft.length <= 1}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {step === "review" ? (
              <div className="space-y-3">
                <div className="rounded-md border p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Already requested documents ({docs.length})
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    These remain visible in this review section and in the same client portal request.
                  </p>
                  <div className="mt-2 max-h-28 space-y-1 overflow-y-auto pr-1 text-sm">
                    {docs.map((existing) => (
                      <div key={existing.id} className="flex items-center justify-between">
                        <span className="truncate">{existing.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {existing.category || "Uncategorized"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    New documents to add ({docsDraft.length})
                  </p>
                  <div className="mt-2 space-y-1 text-sm">
                    {docsDraft.map((draft, idx) => (
                      <div key={`${draft.name}-${idx}`} className="flex items-center justify-between">
                        <span className="truncate font-medium">{draft.name || "Untitled document"}</span>
                        <span className="text-muted-foreground text-xs">
                          {draft.category || "Business-level"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-md border p-3">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                    Notify client via
                  </p>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={notifyChannels.includes("email")}
                        onCheckedChange={(v) => {
                          const enabled = Boolean(v);
                          setNotifyChannels((prev) => {
                            const next: Array<"email" | "sms"> = enabled
                              ? Array.from(new Set([...prev, "email"]))
                              : prev.filter((x) => x !== "email");
                            return next.length > 0 ? next : ["email"];
                          });
                        }}
                      />
                      Email
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={notifyChannels.includes("sms")}
                        onCheckedChange={(v) => {
                          const enabled = Boolean(v);
                          setNotifyChannels((prev) => {
                            const next: Array<"email" | "sms"> = enabled
                              ? Array.from(new Set([...prev, "sms"]))
                              : prev.filter((x) => x !== "sms");
                            return next.length > 0 ? next : ["email"];
                          });
                        }}
                      />
                      SMS
                    </label>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-muted-foreground text-xs">
                        Next reminder date (optional)
                      </label>
                      <Input
                        type="date"
                        value={notifyDate}
                        onChange={(e) => setNotifyDate(e.target.value)}
                        min={toDateInputValue(new Date())}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-muted-foreground text-xs">
                        Escalation date (optional)
                      </label>
                      <Input
                        type="date"
                        value={escalationDate}
                        onChange={(e) => setEscalationDate(e.target.value)}
                        min={toDateInputValue(new Date())}
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-md border p-3">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                    Reminder & escalation status
                  </p>
                  <div className="space-y-2 text-sm">
                    <div className="rounded-md border bg-slate-50 px-2 py-2">
                      {activeReminderDate ? (
                        <p className="text-slate-700">
                          Current reminder is already active for{" "}
                          <strong>{formatWizardDate(activeReminderDate)}</strong>. Add a
                          new reminder date if you want another follow-up.
                        </p>
                      ) : (
                        <p className="text-slate-700">
                          No active upcoming reminder. You can add one with a date above.
                        </p>
                      )}
                    </div>
                    <div className="rounded-md border bg-slate-50 px-2 py-2">
                      {activeEscalationDate ? (
                        <p className="text-slate-700">
                          Current escalation is set for{" "}
                          <strong>{formatWizardDate(activeEscalationDate)}</strong>. Choose
                          a new escalation date if you want to override it.
                        </p>
                      ) : (
                        <p className="text-slate-700">
                          No active escalation is currently scheduled.
                        </p>
                      )}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="text-muted-foreground text-xs">
                          Escalation recipient
                        </span>
                        <select
                          value={escalationRecipient}
                          onChange={(e) =>
                            setEscalationRecipient(
                              e.target.value === "admin" ? "admin" : "request_owner",
                            )
                          }
                          className="border-input h-9 w-full rounded-md border px-3 text-sm"
                        >
                          <option value="request_owner">Request owner</option>
                          <option value="admin">Admin</option>
                        </select>
                      </label>
                      <div className="text-muted-foreground flex items-end gap-1 text-xs">
                        <CalendarClock className="size-3.5" />
                        Schedule is computed from the original sent date.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setAddOpen(false);
                resetAdditionalWizard();
              }}
            >
              Cancel
            </Button>
            {step !== "source" ? (
              <Button
                variant="outline"
                onClick={() =>
                  setStep((prev) =>
                    prev === "review" ? "documents" : "source",
                  )
                }
              >
                Back
              </Button>
            ) : null}
            {step !== "review" ? (
              <Button
                onClick={() => {
                  if (step === "source") {
                    if (source === "template" && !templateId) {
                      toast.error("Choose a template or start from scratch.");
                      return;
                    }
                    let nextDrafts = docsDraft;
                    if (source === "template") {
                      const templateDrafts = buildTemplateDrafts(templateId);
                      setDocsDraft(templateDrafts);
                      nextDrafts = templateDrafts;
                    }
                    if (source === "template" && nextDrafts.length === 0) {
                      toast.error(
                        "All documents in this template are already requested for this client.",
                      );
                      return;
                    }
                    setStep("documents");
                    return;
                  }
                  const invalid = docsDraft.some(
                    (doc) =>
                      !doc.name.trim() ||
                      (!doc.applies_to_primary && !doc.applies_to_secondary),
                  );
                  if (invalid) {
                    toast.error(
                      "Every additional document needs a name and applicant scope.",
                    );
                    return;
                  }
                  setStep("review");
                }}
              >
                Continue
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            ) : (
              <Button
                onClick={() => void submitAdditionalDocument()}
                disabled={submitPending || addDocument.isPending}
              >
                {submitPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : null}
                Request {docsDraft.length > 1 ? "documents" : "document"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function DocumentRow({
  doc,
  requestUuid,
  canReview,
  canViewFiles,
}: {
  doc: RequestDocument;
  requestUuid: string;
  canReview: boolean;
  canViewFiles: boolean;
}) {
  const review = useReviewDocument(requestUuid);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState("");
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [viewLoading, setViewLoading] = React.useState(false);
  const [downloadLoading, setDownloadLoading] = React.useState(false);
  const [metadataOpen, setMetadataOpen] = React.useState(false);
  const [metadataLoading, setMetadataLoading] = React.useState(false);
  const [metadataSaving, setMetadataSaving] = React.useState(false);
  const [metadata, setMetadata] = React.useState<DocumentMetadataExtraction | null>(null);
  const [overrideReason, setOverrideReason] = React.useState("");
  const [overrideData, setOverrideData] = React.useState<Record<string, string>>({});

  const canViewFile =
    canViewFiles &&
    doc.active_file &&
    doc.active_file.virus_scan_status !== "infected";
  const canDownloadFile = canViewFile && doc.status === "approved";

  const viewFile = async () => {
    if (!canViewFile) return;
    setViewLoading(true);
    try {
      const { url } = await http<FileDownloadUrlResult>(
        `/api/documents/${doc.id}/download-url`,
      );
      const opened = window.open(url, "_blank", "noopener,noreferrer");
      if (!opened) {
        toast.error("Popup blocked. Please allow popups and try again.");
      }
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not open file.",
      );
    } finally {
      setViewLoading(false);
    }
  };

  const downloadFile = async () => {
    if (!canDownloadFile) {
      toast.error("Download is available only after this document is approved.");
      return;
    }
    setDownloadLoading(true);
    try {
      const { url } = await http<FileDownloadUrlResult>(
        `/api/documents/${doc.id}/download-url?disposition=attachment`,
      );
      // Navigate directly so browsers treat it as a normal download flow.
      window.location.assign(url);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not open file.",
      );
    } finally {
      setDownloadLoading(false);
    }
  };

  const performApprove = async () => {
    try {
      await review.mutateAsync({
        documentUuid: doc.id,
        input: { decision: "approved" },
      });
      toast.success(`Approved ${doc.name}`);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not approve.",
      );
    }
  };

  const performReject = async () => {
    try {
      await review.mutateAsync({
        documentUuid: doc.id,
        input: { decision: "rejected", reason: rejectReason.trim() },
      });
      toast.success(`Rejected ${doc.name}`);
      setRejectOpen(false);
      setRejectReason("");
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not reject.",
      );
    }
  };

  const canAct = canReview && doc.status === "submitted";
  const canManageMetadata = canReview && Boolean(doc.active_file);

  const openMetadata = async () => {
    if (!canManageMetadata) return;
    setMetadataOpen(true);
    setMetadataLoading(true);
    try {
      const data = await http<DocumentMetadataExtraction | null>(
        `/api/documents/${doc.id}/metadata`,
      );
      setMetadata(data);
      const current = Object.entries((data?.resolved_data ?? {}) as Record<string, unknown>).reduce(
        (acc, [key, value]) => {
          acc[key] = value == null ? "" : String(value);
          return acc;
        },
        {} as Record<string, string>,
      );
      setOverrideData(current);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not load metadata.");
    } finally {
      setMetadataLoading(false);
    }
  };

  const saveMetadata = async () => {
    if (!overrideReason.trim()) {
      toast.error("Please provide an override reason.");
      return;
    }
    const payload = Object.entries(overrideData).reduce((acc, [k, v]) => {
      if (v.trim()) acc[k] = v.trim();
      return acc;
    }, {} as Record<string, string>);
    if (Object.keys(payload).length === 0) {
      toast.error("Add at least one metadata field.");
      return;
    }

    setMetadataSaving(true);
    try {
      const updated = await http<DocumentMetadataExtraction>(`/api/documents/${doc.id}/metadata`, {
        method: "PATCH",
        body: { override_data: payload, override_reason: overrideReason.trim() },
      });
      setMetadata(updated);
      toast.success("Metadata override saved.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not save metadata.");
    } finally {
      setMetadataSaving(false);
    }
  };

  const reprocessMetadata = async () => {
    setMetadataSaving(true);
    try {
      await http<{ queued: boolean }>(`/api/documents/${doc.id}/metadata/reprocess`, {
        method: "POST",
      });
      toast.success("Reprocess queued.");
      await openMetadata();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not reprocess metadata.");
    } finally {
      setMetadataSaving(false);
    }
  };

  return (
    <li id={`request-document-${doc.id}`} className="rounded-md border p-3 scroll-mt-24 transition-shadow">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{doc.name}</span>
            <StatusBadge status={doc.status} />
            {doc.is_required ? null : (
              <Badge variant="secondary" className="h-5 text-[10px]">
                Optional
              </Badge>
            )}
            {doc.applies_to_primary ? (
              <Badge variant="outline" className="h-5 text-[10px] font-normal">
                Primary
              </Badge>
            ) : null}
            {doc.applies_to_secondary ? (
              <Badge variant="outline" className="h-5 text-[10px] font-normal">
                Co-applicant
              </Badge>
            ) : null}
            {doc.category ? (
              <span className="text-muted-foreground text-xs">{doc.category}</span>
            ) : null}
          </div>
          {doc.description ? (
            <p className="text-muted-foreground text-xs">{doc.description}</p>
          ) : null}
          {doc.active_file ? (
            <p className="text-muted-foreground text-xs">
              v{doc.active_file.version} · {doc.active_file.filename} · {
                formatSize(doc.active_file.size_bytes)
              }
              {doc.active_file.virus_scan_status === "infected" ? (
                <span className="text-destructive ml-2 inline-flex items-center gap-1">
                  <ShieldAlert aria-hidden className="size-3" />
                  Malware detected
                </span>
              ) : null}
            </p>
          ) : null}
          {doc.reject_reason ? (
            <p className="text-destructive text-xs">
              Rejected: {doc.reject_reason}
            </p>
          ) : null}
        </div>

        {canReview || canViewFile ? (
          <div className="flex items-center gap-2">
            {canViewFile ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void viewFile()}
                  disabled={viewLoading || downloadLoading}
                >
                  {viewLoading ? (
                    <Loader2 aria-hidden className="size-4 animate-spin" />
                  ) : (
                    <ExternalLink aria-hidden className="size-4" />
                  )}
                  View
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void downloadFile()}
                  disabled={viewLoading || downloadLoading || !canDownloadFile}
                  title={
                    canDownloadFile
                      ? "Download approved PDF"
                      : "Download enabled only when document is approved"
                  }
                >
                  {downloadLoading ? (
                    <Loader2 aria-hidden className="size-4 animate-spin" />
                  ) : (
                    <Download aria-hidden className="size-4" />
                  )}
                  Download
                </Button>
              </>
            ) : null}
            {canReview ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUploadOpen(true)}
              >
                <Upload aria-hidden />
                {doc.active_file ? "Replace" : "Upload"}
              </Button>
            ) : null}
            {canManageMetadata ? (
              <Button variant="outline" size="sm" onClick={() => void openMetadata()}>
                Metadata
              </Button>
            ) : null}
            {canReview && canAct ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setRejectOpen(true)}
                  disabled={review.isPending}
                >
                  <X aria-hidden />
                  Reject
                </Button>
                <Button
                  size="sm"
                  onClick={performApprove}
                  disabled={review.isPending}
                >
                  {review.isPending ? (
                    <Loader2 aria-hidden className="animate-spin" />
                  ) : (
                    <Check aria-hidden />
                  )}
                  Approve
                </Button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      <DocumentUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        doc={doc}
        requestUuid={requestUuid}
      />

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject {doc.name}</DialogTitle>
            <DialogDescription>
              The applicant will see this reason and can re-upload.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            rows={4}
            placeholder="e.g. Payslip is older than 60 days"
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={rejectReason.trim().length === 0 || review.isPending}
              onClick={performReject}
            >
              {review.isPending ? (
                <Loader2 aria-hidden className="animate-spin" />
              ) : null}
              Reject document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={metadataOpen} onOpenChange={setMetadataOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Metadata extraction</DialogTitle>
            <DialogDescription>
              Review OCR/AI fields, confidence, and save admin overrides.
            </DialogDescription>
          </DialogHeader>
          {metadataLoading ? (
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" /> Loading metadata...
            </div>
          ) : (
            <div className="space-y-4">
              <div className="text-sm">
                <p>
                  Status: <span className="font-medium">{metadata?.status ?? "not_processed"}</span>
                </p>
                <p>
                  Type: <span className="font-medium">{metadata?.document_type ?? "-"}</span>
                </p>
                <p>
                  Confidence:{" "}
                  <span className="font-medium">
                    {metadata?.overall_confidence != null
                      ? `${metadata.overall_confidence.toFixed(1)}%`
                      : "-"}
                  </span>
                </p>
              </div>
              {Object.keys(overrideData).length === 0 ? (
                <p className="text-muted-foreground text-sm">No extracted fields yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Object.entries(overrideData).map(([key, value]) => (
                    <label key={key} className="space-y-1">
                      <span className="text-xs font-medium">{key}</span>
                      <Input
                        value={value}
                        onChange={(event) =>
                          setOverrideData((prev) => ({ ...prev, [key]: event.target.value }))
                        }
                      />
                      <span className="text-muted-foreground text-[11px]">
                        Confidence: {metadata?.confidence_scores?.[key] ?? "-"}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              <label className="space-y-1">
                <span className="text-xs font-medium">Override reason (required)</span>
                <Textarea
                  value={overrideReason}
                  onChange={(event) => setOverrideReason(event.target.value)}
                  placeholder="Explain why this correction is needed"
                  rows={3}
                />
              </label>
              {metadata?.error_message ? (
                <p className="text-destructive text-xs">{metadata.error_message}</p>
              ) : null}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => void reprocessMetadata()} disabled={metadataSaving}>
              Reprocess
            </Button>
            <Button onClick={() => void saveMetadata()} disabled={metadataSaving || metadataLoading}>
              {metadataSaving ? <Loader2 className="size-4 animate-spin" /> : null}
              Save overrides
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}

function StatusBadge({ status }: { status: RequestDocument["status"] }) {
  const tone: Record<RequestDocument["status"], string> = {
    requested: "border-border text-muted-foreground",
    submitted: "border-sky-500/30 text-sky-600 bg-sky-500/10",
    approved: "border-emerald-500/30 text-emerald-600 bg-emerald-500/10",
    rejected: "border-destructive/30 text-destructive bg-destructive/10",
    not_applicable: "border-border text-muted-foreground",
  };
  const label: Record<RequestDocument["status"], string> = {
    requested: "Awaiting upload",
    submitted: "Submitted",
    approved: "Approved",
    rejected: "Rejected",
    not_applicable: "N/A",
  };
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${tone[status]}`}
    >
      {label[status]}
    </span>
  );
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatWizardDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return toDateInputValue(date);
  }
}

function normalizeDocumentName(input: string | null | undefined): string {
  return (input ?? "").trim().toLowerCase();
}
