"use client";

import { Controller, type UseFormReturn } from "react-hook-form";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { datetimeLocalToIso, isoToDatetimeLocalValue } from "@/lib/datetime-local";
import type { CreateRequestInput } from "@/lib/api/schemas/requests";
import type { Template } from "@/lib/api/schemas/templates";

type Props = {
  form: UseFormReturn<CreateRequestInput>;
  templates: Template[];
};

/**
 * Review step — summary, deadline, and portal upload rule before submit.
 */
export function WizardStepReview({ form, templates }: Props) {
  const values = form.getValues();
  const template = templates.find((t) => t.id === values.template_uuid);

  return (
    <div className="space-y-4 rounded-md border p-6">
      <h2 className="text-base font-medium">Review</h2>

      <section>
        <h3 className="text-muted-foreground text-xs uppercase tracking-wide">
          Template
        </h3>
        <p className="mt-1 text-sm">
          {template?.name ?? "Manual — no template selected"}
        </p>
      </section>

      <section>
        <h3 className="text-muted-foreground text-xs uppercase tracking-wide">
          Primary applicant
        </h3>
        <dl className="mt-1 grid gap-1 text-sm sm:grid-cols-2">
          <Row label="Name" value={values.primary_applicant.name} />
          <Row label="Email" value={values.primary_applicant.email || "—"} />
          <Row label="Phone" value={values.primary_applicant.phone || "—"} />
          <Row
            label="Loan scenario"
            value={values.primary_applicant.loan_scenario || "—"}
          />
        </dl>
      </section>

      {values.has_secondary_applicant ? (
        <section>
          <h3 className="text-muted-foreground text-xs uppercase tracking-wide">
            Secondary applicant
          </h3>
          <dl className="mt-1 grid gap-1 text-sm sm:grid-cols-2">
            <Row label="Name" value={values.secondary_applicant?.name || "—"} />
            <Row label="Email" value={values.secondary_applicant?.email || "—"} />
            <Row label="Phone" value={values.secondary_applicant?.phone || "—"} />
          </dl>
        </section>
      ) : null}

      <section className="space-y-3">
        <h3 className="text-muted-foreground text-xs uppercase tracking-wide">
          Deadline <span className="text-destructive">*</span>
        </h3>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
          <Controller
            name="due_at"
            control={form.control}
            render={({ field, fieldState }) => (
              <div className="min-w-0 flex-1 space-y-1">
                <Input
                  type="datetime-local"
                  aria-invalid={fieldState.invalid}
                  aria-required
                  className="max-w-full md:max-w-md"
                  value={isoToDatetimeLocalValue(field.value)}
                  onChange={(e) => field.onChange(datetimeLocalToIso(e.target.value))}
                />
                {fieldState.error ? (
                  <p className="text-destructive text-xs">{fieldState.error.message}</p>
                ) : (
                  <p className="text-muted-foreground max-w-lg text-xs">
                    Shown on the client portal and used for reminders and “at risk” metrics.
                  </p>
                )}
              </div>
            )}
          />

          <Controller
            name="allow_portal_upload_after_due_at"
            control={form.control}
            render={({ field }) => (
              <div className="bg-muted/35 shrink-0 space-y-2 rounded-lg border p-4 lg:max-w-[280px]">
                <div className="flex items-start justify-between gap-3">
                  <Label
                    htmlFor="review-allow-upload-after-deadline"
                    className="cursor-pointer text-sm leading-snug font-medium"
                  >
                    Allow document uploads after the deadline
                  </Label>
                  <Switch
                    id="review-allow-upload-after-deadline"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </div>
                <p className="text-muted-foreground text-xs leading-snug">
                  When this is off, applicants cannot upload files or mark documents unavailable once the due date has passed.
                </p>
              </div>
            )}
          />
        </div>
      </section>

      <section>
        <h3 className="text-muted-foreground text-xs uppercase tracking-wide">
          Documents ({values.documents?.length ?? 0})
        </h3>
        <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
          {(values.documents ?? []).map((d, i) => (
            <li key={i}>
              <span className="font-medium">{d.name}</span>
              {d.category ? (
                <span className="text-muted-foreground"> · {d.category}</span>
              ) : null}
              {d.is_required ? null : (
                <span className="text-muted-foreground"> · optional</span>
              )}
              <span className="text-muted-foreground">
                {" "}
                ·{" "}
                {[d.applies_to_primary && "Primary", d.applies_to_secondary && "Co-applicant"]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="font-medium">{value ?? "—"}</dd>
    </div>
  );
}
