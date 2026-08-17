"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useCreateTemplate,
  useTemplate,
  useUpdateTemplate,
} from "@/hooks/use-templates";
import { useDocumentCategories } from "@/hooks/use-document-categories";
import { useDocumentLibrary } from "@/hooks/use-document-library";
import { ApiError } from "@/lib/api/errors";
import {
  templateFormSchema,
  type TemplateFormValues,
  type TemplateInput,
} from "@/lib/api/schemas/templates";
import { applyApiValidation } from "@/lib/api/form-errors";

import { TemplateEditorForm } from "./template-editor-form";

type Props =
  | { mode: "create"; uuid?: never }
  | { mode: "edit"; uuid: string };

/**
 * Template editor — drives both /templates/new and /templates/{id}/edit.
 *
 * Uses React Hook Form + Zod for validation, and a sortable `useFieldArray`
 * for the document list. Submits go through the BFF hooks, which invalidate
 * the TanStack query cache so the list refreshes automatically.
 */
export function TemplateEditorPage(props: Props) {
  const router = useRouter();
  const isEdit = props.mode === "edit";
  const existingQuery = useTemplate(isEdit ? props.uuid : undefined);

  const defaultValues: TemplateFormValues = React.useMemo(
    () => ({
      name: "",
      description: "",
      default_due_days: 14,
      reminder_schedule: [],
      reminder_channels: ["email"],
      documents: [],
    }),
    [],
  );

  const form = useForm<TemplateFormValues>({
    resolver: zodResolver(templateFormSchema),
    defaultValues,
    mode: "onBlur",
  });

  const fieldArray = useFieldArray<TemplateFormValues, "documents">({
    control: form.control,
    name: "documents",
  });

  React.useEffect(() => {
    if (!isEdit || !existingQuery.data) return;
    const t = existingQuery.data;
    form.reset({
      name: t.name,
      description: t.description ?? "",
      default_due_days: t.default_due_days,
      reminder_schedule: t.reminder_schedule?.length ? t.reminder_schedule : [],
      reminder_channels: t.reminder_channels?.length ? t.reminder_channels : ["email"],
      documents: (t.documents ?? []).map((d) => ({
        name: d.name,
        category: d.category ?? "",
        description: d.description ?? "",
        is_required: d.is_required,
        applies_to_primary: d.applies_to_primary ?? true,
        applies_to_secondary: d.applies_to_secondary ?? false,
        accepted_formats: (d.accepted_formats ?? ["pdf", "jpg", "png", "docx", "xlsx"]).filter((f) =>
          ["pdf", "jpg", "jpeg", "png", "docx", "doc", "xlsx"].includes(f),
        ) as TemplateFormValues["documents"][number]["accepted_formats"],
        max_size_mb: d.max_size_mb,
        document_library_item_id: d.document_library_item_id ?? undefined,
      })),
    });
  }, [existingQuery.data, form, isEdit]);

  const create = useCreateTemplate();
  const update = useUpdateTemplate(isEdit ? props.uuid : "__new__");
  const library = useDocumentLibrary({ status: "active" });
  const categories = useDocumentCategories({ status: "active" });

  const onSubmit = form.handleSubmit(async (values) => {
    const payload: TemplateInput = {
      name: values.name,
      description: values.description,
      default_due_days: 14,
      documents: values.documents.map(({ document_library_item_id, ...doc }) => ({
        ...doc,
        ...(document_library_item_id
          ? { document_library_item_uuid: document_library_item_id }
          : {}),
      })),
      reminder_schedule: null,
      reminder_channels: undefined,
    };
    try {
      if (isEdit) {
        const template = await update.mutateAsync(payload);
        toast.success(`Saved “${template.name}”`);
        router.push(`/templates/${template.id}`);
      } else {
        const template = await create.mutateAsync(payload);
        toast.success(`Created “${template.name}”`);
        router.push(`/templates/${template.id}`);
      }
    } catch (error) {
      if (error instanceof ApiError) {
        applyApiValidation(error, form.setError);
        toast.error(error.message);
        return;
      }
      toast.error("Something went wrong saving the template.");
    }
  });

  if (isEdit && existingQuery.isLoading) {
    return <EditorSkeleton />;
  }
  if (isEdit && existingQuery.isError) {
    const message =
      existingQuery.error instanceof ApiError
        ? existingQuery.error.message
        : "Template not found.";
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load template</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    );
  }

  const isSubmitting = form.formState.isSubmitting || create.isPending || update.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href={isEdit ? `/templates/${props.uuid}` : "/templates"}>
              <ArrowLeft aria-hidden />
              {isEdit ? "Back to template" : "Back to templates"}
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isEdit ? "Edit template" : "New template"}
          </h1>
          <p className="text-muted-foreground text-sm">
            Drag documents to reorder. Changes only affect new requests — existing
            requests keep the snapshot they were created with.
          </p>
        </div>

        <Button form="template-editor-form" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 aria-hidden className="animate-spin" />
          ) : (
            <Save aria-hidden />
          )}
          {isEdit ? "Save changes" : "Create template"}
        </Button>
      </div>

      <Alert>
        <AlertTitle>Request-time settings</AlertTitle>
        <AlertDescription>
          Due date and reminder schedule are configured when sending documents to a client,
          so templates stay reusable across different client scenarios.
        </AlertDescription>
      </Alert>

      <TemplateEditorForm
        form={form}
        fieldArray={fieldArray}
        libraryItems={library.data ?? []}
        categories={categories.data ?? []}
        onSubmit={onSubmit}
      />

      <div className="sticky bottom-4 z-20 flex justify-end">
        <div className="rounded-xl border bg-background/95 p-2 shadow-lg backdrop-blur">
          <Button size="lg" form="template-editor-form" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 aria-hidden className="animate-spin" />
            ) : (
              <Save aria-hidden />
            )}
            {isEdit ? "Save changes" : "Create template"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function EditorSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
