"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDocumentCategories } from "@/hooks/use-document-categories";
import type { CreateRequestInput } from "@/lib/api/schemas/requests";

type Props = { form: UseFormReturn<CreateRequestInput> };

export function WizardStepDocuments({ form }: Props) {
  const categoriesQuery = useDocumentCategories({ status: "active" });
  const fa = useFieldArray({ control: form.control, name: "documents" });
  const hasSecondary = form.watch("has_secondary_applicant");
  const docs = form.watch("documents") ?? [];

  React.useEffect(() => {
    if (hasSecondary) return;
    const n = (form.getValues("documents") ?? []).length;
    for (let i = 0; i < n; i += 1) {
      form.setValue(`documents.${i}.applies_to_secondary`, false);
    }
  }, [hasSecondary, form]);

  const add = () =>
    fa.append({
      name: "",
      category: "",
      description: "",
      is_required: true,
      applies_to_primary: true,
      applies_to_secondary: hasSecondary,
      accepted_formats: ["pdf", "jpg", "png", "docx", "xlsx"],
      max_size_mb: 20,
    });

  const categoryCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const doc of docs) {
      const key = (doc.category || "Uncategorized").trim() || "Uncategorized";
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return [...map.entries()];
  }, [docs]);

  return (
    <div className="space-y-4 rounded-md border p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-medium">Documents to request</h2>
          <p className="text-muted-foreground text-sm">
            Tweak the list before sending. Tip: the applicant sees these in order.
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={add}>
          <Plus aria-hidden />
          Add document
        </Button>
      </div>

      {fa.fields.length === 0 ? (
        <p className="text-muted-foreground rounded-md border border-dashed p-6 text-center text-sm">
          No documents yet — add one above or go back and pick a template.
        </p>
      ) : null}

      {categoryCounts.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border p-2">
          <p className="text-muted-foreground text-xs font-medium">Bulk remove category:</p>
          {categoryCounts.map(([category, count]) => (
            <Button
              key={category}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const docs = form.getValues("documents") ?? [];
                const filtered = docs.filter(
                  (doc) => ((doc.category || "Uncategorized").trim() || "Uncategorized") !== category,
                );
                form.setValue("documents", filtered, { shouldValidate: true, shouldDirty: true });
              }}
            >
              {category} ({count})
            </Button>
          ))}
        </div>
      ) : null}

      <ol className="space-y-3">
        {fa.fields.map((field, index) => (
          <li key={field.id} className="rounded-md border p-3">
            <div className="grid gap-3 md:grid-cols-2">
              <FormField
                control={form.control}
                name={`documents.${index}.name`}
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Name</FormLabel>
                    <FormControl>
                      <Input {...f} placeholder="e.g. Payslip (last 2)" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`documents.${index}.category`}
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Category</FormLabel>
                    <FormControl>
                      <Select value={f.value || undefined} onValueChange={f.onChange}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {(categoriesQuery.data ?? []).map((category) => (
                            <SelectItem key={category.id} value={category.name}>
                              {category.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name={`documents.${index}.description`}
              render={({ field: f }) => (
                <FormItem className="mt-3">
                  <FormLabel className="text-xs">Notes for applicant</FormLabel>
                  <FormControl>
                    <Textarea
                      {...f}
                      rows={2}
                      placeholder="Optional — what to upload or how."
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="mt-3 space-y-2">
              <p className="text-muted-foreground text-xs font-medium">
                Request from
              </p>
              <div className="flex flex-wrap gap-4">
                <FormField
                  control={form.control}
                  name={`documents.${index}.applies_to_primary`}
                  render={({ field: f }) => (
                    <FormItem className="flex items-center gap-2 space-y-0">
                      <FormControl>
                        <Checkbox
                          id={`primary-${field.id}`}
                          checked={Boolean(f.value)}
                          onCheckedChange={(v) => f.onChange(Boolean(v))}
                        />
                      </FormControl>
                      <Label htmlFor={`primary-${field.id}`} className="text-xs">
                        Primary applicant
                      </Label>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`documents.${index}.applies_to_secondary`}
                  render={({ field: f }) => (
                    <FormItem className="flex items-center gap-2 space-y-0">
                      <FormControl>
                        <Checkbox
                          id={`secondary-${field.id}`}
                          checked={Boolean(f.value)}
                          disabled={!hasSecondary}
                          onCheckedChange={(v) => f.onChange(Boolean(v))}
                        />
                      </FormControl>
                      <Label
                        htmlFor={`secondary-${field.id}`}
                        className="text-xs"
                      >
                        Co-applicant
                        {!hasSecondary ? (
                          <span className="text-muted-foreground">
                            {" "}
                            (enable on Applicant step)
                          </span>
                        ) : null}
                      </Label>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-4">
              <FormField
                control={form.control}
                name={`documents.${index}.is_required`}
                render={({ field: f }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox
                        id={`required-${field.id}`}
                        checked={Boolean(f.value)}
                        onCheckedChange={(v) => f.onChange(Boolean(v))}
                      />
                    </FormControl>
                    <Label htmlFor={`required-${field.id}`} className="text-xs">
                      Required
                    </Label>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`documents.${index}.max_size_mb`}
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Max size (MB)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        className="w-24"
                        {...f}
                        onChange={(e) => f.onChange(e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="ml-auto">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove document ${index + 1}`}
                  onClick={() => fa.remove(index)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ol>

      {form.formState.errors.documents?.message ? (
        <p className="text-destructive text-sm">
          {String(form.formState.errors.documents.message)}
        </p>
      ) : null}
    </div>
  );
}
