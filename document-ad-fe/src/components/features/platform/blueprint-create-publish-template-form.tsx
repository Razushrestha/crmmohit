"use client";

import { ChevronDown, ChevronUp, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";

import { createAndPublishBlueprintTemplateFromLibraryFormAction } from "@/lib/actions/platform";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";

export type BlueprintLibraryDocOption = {
  id: string;
  name: string;
  category: string | null;
  default_description: string | null;
};

type TemplateLine = BlueprintLibraryDocOption;

function PublishSubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={disabled || pending} className="shrink-0">
      <FileText className="mr-2 size-4" aria-hidden />
      Publish
    </Button>
  );
}

export function BlueprintCreatePublishTemplateForm({
  industry,
  redirectTab,
  redirectBusiness,
  libraryDocuments,
  businessLabel,
}: {
  industry: string;
  redirectTab: string;
  redirectBusiness: string;
  libraryDocuments: BlueprintLibraryDocOption[];
  businessLabel: string;
}) {
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [lines, setLines] = useState<TemplateLine[]>([]);
  const linesPayload = useMemo(
    () =>
      lines.map((l) => ({
        id: l.id,
        name: l.name,
        category: l.category ?? "",
        default_description: l.default_description ?? "",
      })),
    [lines],
  );

  const addedIds = useMemo(() => new Set(lines.map((l) => l.id)), [lines]);

  const filteredLibrary = useMemo(() => {
    const q = search.trim().toLowerCase();
    return libraryDocuments.filter((doc) => {
      if (addedIds.has(doc.id)) return false;
      if (!q) return true;
      const cat = (doc.category ?? "").toLowerCase();
      return doc.name.toLowerCase().includes(q) || cat.includes(q);
    });
  }, [libraryDocuments, addedIds, search]);

  const allowedBlueprintIds = useMemo(
    () => libraryDocuments.map((d) => d.id).join(","),
    [libraryDocuments],
  );

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function addSelectedToTemplate() {
    setLines((prev) => {
      const have = new Set(prev.map((l) => l.id));
      const next = [...prev];
      for (const doc of libraryDocuments) {
        if (selectedIds.has(doc.id) && !have.has(doc.id)) {
          next.push({
            id: doc.id,
            name: doc.name,
            category: doc.category,
            default_description: doc.default_description,
          });
        }
      }
      return next;
    });
    setSelectedIds(new Set());
  }

  function removeLine(id: string) {
    setLines((prev) => prev.filter((l) => l.id !== id));
  }

  function moveLine(index: number, delta: -1 | 1) {
    const j = index + delta;
    setLines((prev) => {
      if (j < 0 || j >= prev.length) return prev;
      const copy = [...prev];
      const tmp = copy[index];
      copy[index] = copy[j]!;
      copy[j] = tmp!;
      return copy;
    });
  }

  const libraryEmpty = libraryDocuments.length === 0;
  const canPublish = lines.length > 0 && !libraryEmpty;

  return (
    <form action={createAndPublishBlueprintTemplateFromLibraryFormAction} className="space-y-4">
      <input type="hidden" name="industry" value={industry} />
      <input type="hidden" name="redirect_tab" value={redirectTab} />
      <input type="hidden" name="redirect_business" value={redirectBusiness} />
      <input type="hidden" name="allowed_blueprint_ids" value={allowedBlueprintIds} />
      <input type="hidden" name="lines_json" value={JSON.stringify(linesPayload)} />

      <Card className="border-brand-200/80 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Template details</CardTitle>
          <p className="text-muted-foreground text-xs">
            Default template for{" "}
            <span className="text-foreground font-medium">{businessLabel}</span>. Lines below copy names and
            descriptions from blueprint documents at publish time.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-1">
            <label className="text-muted-foreground text-xs" htmlFor="blueprint-template-name">
              Template name
            </label>
            <input
              id="blueprint-template-name"
              name="name"
              maxLength={200}
              required
              className="border-input h-9 w-full rounded-md border px-3 text-sm"
              placeholder="e.g. Home loan — first home buyer"
            />
          </div>
          <div className="grid gap-1">
            <label className="text-muted-foreground text-xs" htmlFor="blueprint-template-desc">
              Description
            </label>
            <textarea
              id="blueprint-template-desc"
              name="description"
              rows={2}
              maxLength={2000}
              className="border-input w-full rounded-md border px-3 py-2 text-sm"
              placeholder="Optional — internal note about when to use this template."
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-brand-200/80 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Add from document library</CardTitle>
          <p className="text-muted-foreground text-xs">
            Pick blueprint documents for this business type. Already-added documents are hidden automatically.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={libraryEmpty}
            className="border-input h-9 w-full rounded-md border px-3 text-sm"
            placeholder="Search library by document or category"
            aria-label="Search blueprint documents"
          />

          <div
            className={`border-input max-h-56 overflow-y-auto rounded-md border bg-muted/20 p-2${libraryEmpty ? " opacity-60" : ""}`}
          >
            {libraryEmpty ? (
              <p className="text-muted-foreground px-2 py-6 text-center text-sm">
                No blueprint documents for this business type yet — add documents on the Documents tab first.
              </p>
            ) : filteredLibrary.length === 0 ? (
              <p className="text-muted-foreground px-2 py-6 text-center text-sm">
                No library documents found.
              </p>
            ) : (
              <ul className="space-y-1">
                {filteredLibrary.map((doc) => {
                  const checked = selectedIds.has(doc.id);
                  return (
                    <li key={doc.id}>
                      <label className="hover:bg-muted/80 flex cursor-pointer items-start gap-3 rounded-md px-2 py-2">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleSelect(doc.id)}
                          className="mt-0.5"
                          aria-label={`Select ${doc.name}`}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="font-medium text-sm leading-snug">{doc.name}</span>
                          <span className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                            {doc.category ? (
                              <Badge variant="outline" className="font-normal">
                                {doc.category}
                              </Badge>
                            ) : (
                              <span>No category</span>
                            )}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Button
            type="button"
            variant="default"
            disabled={libraryEmpty || selectedIds.size === 0}
            onClick={addSelectedToTemplate}
          >
            Add selected to template
          </Button>
        </CardContent>
      </Card>

      <Card className="border-brand-200/80 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Documents</CardTitle>
          <p className="text-muted-foreground text-xs">
            Reorder with arrows. The order here is the order applicants see on requests built from this template.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {lines.length === 0 ? (
            <div className="border-muted-foreground/25 text-muted-foreground rounded-lg border border-dashed px-4 py-10 text-center text-sm">
              No documents yet — add one above.
            </div>
          ) : (
            <ul className="space-y-2">
              {lines.map((line, index) => (
                <li
                  key={line.id}
                  className="border-input flex flex-col gap-2 rounded-lg border bg-card p-3 sm:flex-row sm:items-start"
                >
                  <div className="flex shrink-0 gap-1 sm:flex-col">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      disabled={index === 0}
                      onClick={() => moveLine(index, -1)}
                      aria-label="Move up"
                    >
                      <ChevronUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      disabled={index === lines.length - 1}
                      onClick={() => moveLine(index, 1)}
                      aria-label="Move down"
                    >
                      <ChevronDown className="size-4" />
                    </Button>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium text-sm leading-snug">{line.name}</p>
                    <div className="flex flex-wrap gap-2">
                      {line.category ? (
                        <Badge variant="secondary" className="font-normal">
                          {line.category}
                        </Badge>
                      ) : null}
                    </div>
                    {line.default_description ? (
                      <p className="text-muted-foreground text-xs leading-relaxed">{line.default_description}</p>
                    ) : (
                      <p className="text-muted-foreground text-xs italic">No default description</p>
                    )}
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => removeLine(line.id)}>
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <PublishSubmitButton disabled={!canPublish} />
      </div>
    </form>
  );
}
