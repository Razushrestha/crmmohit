"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import {
  type UseFieldArrayReturn,
  type UseFormReturn,
} from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type {
  DocumentCategory,
  DocumentLibraryItem,
} from "@/lib/api/schemas/document-library";
import type { TemplateFormValues } from "@/lib/api/schemas/templates";

import { SortableDocumentsList } from "./sortable-documents-list";

type Props = {
  form: UseFormReturn<TemplateFormValues>;
  fieldArray: UseFieldArrayReturn<TemplateFormValues, "documents", "id">;
  libraryItems: DocumentLibraryItem[];
  categories: DocumentCategory[];
  onSubmit: (event: React.BaseSyntheticEvent) => void;
};

/**
 * Primary template editor form. Splits cleanly into:
 *   - Template-level settings (name, description, due days)
 *   - A sortable list of documents (drag to reorder, inline edit)
 *
 * The parent page owns the `useForm` instance and submission; this
 * component is purely presentational so it's easy to test.
 */
export function TemplateEditorForm({ form, fieldArray, libraryItems, categories, onSubmit }: Props) {
  const addDocument = () =>
    fieldArray.append({
      name: "",
      category: "",
      description: "",
      is_required: false,
      applies_to_primary: true,
      applies_to_secondary: true,
      accepted_formats: ["pdf", "jpg", "png", "docx", "xlsx"],
      max_size_mb: 20,
      document_library_item_id: undefined,
    });

  const [librarySearch, setLibrarySearch] = React.useState("");
  const [selectedLibraryIds, setSelectedLibraryIds] = React.useState<Record<string, boolean>>({});
  const currentTemplateDocs = form.watch("documents");
  const existingTemplateDocNames = React.useMemo(
    () =>
      new Set(
        (currentTemplateDocs ?? [])
          .map((doc) => normalizeDocKey(doc.name))
          .filter((name): name is string => name.length > 0),
      ),
    [currentTemplateDocs],
  );
  const leftoverLibraryItems = React.useMemo(
    () =>
      libraryItems.filter((item) => {
        const key = normalizeDocKey(item.name);
        if (!key) return false;
        return !existingTemplateDocNames.has(key);
      }),
    [libraryItems, existingTemplateDocNames],
  );
  const visibleLibraryItems = React.useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    if (!q) return leftoverLibraryItems;
    return leftoverLibraryItems.filter((item) =>
      `${item.name} ${item.category ?? ""}`.toLowerCase().includes(q),
    );
  }, [leftoverLibraryItems, librarySearch]);

  return (
    <Form {...form}>
      <form
        id="template-editor-form"
        method="post"
        onSubmit={onSubmit}
        noValidate
        className="space-y-6"
      >
        <Card>
          <CardHeader>
            <CardTitle>Template details</CardTitle>
            <CardDescription>
              Give your template a recognisable name.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Template name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. Home loan — first home buyer"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={2}
                      placeholder="Optional — internal note about when to use this template."
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add from document library</CardTitle>
            <CardDescription>
              Pick reusable master documents. Already-added documents are hidden automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              placeholder="Search library by document or category"
              value={librarySearch}
              onChange={(e) => setLibrarySearch(e.target.value)}
            />
            <div className="max-h-72 space-y-2 overflow-auto rounded-md border p-2">
              {visibleLibraryItems.map((item) => (
                <label key={item.id} className="flex items-start gap-2 rounded-md border p-2 text-sm">
                  <Checkbox
                    checked={Boolean(selectedLibraryIds[item.id])}
                    onCheckedChange={(v: boolean) =>
                      setSelectedLibraryIds((prev) => ({ ...prev, [item.id]: Boolean(v) }))
                    }
                  />
                  <span className="min-w-0">
                    <span className="font-medium">{item.name}</span>
                    {item.category ? <span className="text-muted-foreground"> · {item.category}</span> : null}
                    {item.default_description ? (
                      <span className="text-muted-foreground mt-0.5 block line-clamp-2 text-xs">
                        {item.default_description}
                      </span>
                    ) : null}
                  </span>
                </label>
              ))}
              {visibleLibraryItems.length === 0 ? (
                <p className="text-muted-foreground p-2 text-sm">No library documents found.</p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="default"
              className="w-full sm:w-auto"
              disabled={
                visibleLibraryItems.filter((item) => selectedLibraryIds[item.id]).length === 0
              }
              onClick={() => {
                const picked = visibleLibraryItems.filter((item) => selectedLibraryIds[item.id]);
                for (const item of picked) {
                  const key = normalizeDocKey(item.name);
                  if (key && existingTemplateDocNames.has(key)) {
                    continue;
                  }
                  fieldArray.append({
                    name: item.name,
                    category: item.category ?? "",
                    description: item.default_description ?? "",
                    is_required: false,
                    applies_to_primary: item.applies_to_primary,
                    applies_to_secondary: true,
                    accepted_formats: ["pdf", "jpg", "png", "docx", "xlsx"],
                    max_size_mb: item.max_size_mb,
                    document_library_item_id: item.id,
                  });
                }
                setSelectedLibraryIds({});
              }}
            >
              Add selected to template
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Documents</CardTitle>
              <CardDescription>
                Drag to reorder. The order here is the order applicants see.
              </CardDescription>
            </div>
            <Button type="button" onClick={addDocument} variant="default">
              <Plus aria-hidden />
              Add document
            </Button>
          </CardHeader>
          <CardContent>
            <SortableDocumentsList
              form={form}
              fieldArray={fieldArray}
              categories={categories.map((c) => c.name)}
            />
          </CardContent>
        </Card>
      </form>
    </Form>
  );
}

function normalizeDocKey(name: string | null | undefined): string {
  return (name ?? "").trim().toLowerCase();
}
