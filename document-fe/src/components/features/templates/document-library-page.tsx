"use client";

import * as React from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { useDocumentCategories } from "@/hooks/use-document-categories";
import {
  useCreateDocumentLibraryItem,
  useDeleteDocumentLibraryItem,
  useDocumentLibrary,
  useUpdateDocumentLibraryItem,
} from "@/hooks/use-document-library";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";
import type { AuthUser } from "@/lib/api/schemas/auth";
import type {
  DocumentLibraryDeletionPreview,
  DocumentLibraryItem,
} from "@/lib/api/schemas/document-library";

type Props = { user: AuthUser };

export function DocumentLibraryPage({ user }: Props) {
  const canEdit = user.roles.includes("admin") || user.roles.includes("broker");
  const canRemoveLibraryItem = user.roles.includes("admin");
  const itemsQuery = useDocumentLibrary();
  const categoriesQuery = useDocumentCategories({ status: "active" });
  const create = useCreateDocumentLibraryItem();
  const update = useUpdateDocumentLibraryItem();
  const remove = useDeleteDocumentLibraryItem();

  const [draftName, setDraftName] = React.useState("");
  const [draftCategory, setDraftCategory] = React.useState("");
  const [edits, setEdits] = React.useState<
    Record<string, { name: string; description: string; category: string }>
  >({});

  const [removeDialog, setRemoveDialog] = React.useState<{
    item: DocumentLibraryItem | null;
    preview: DocumentLibraryDeletionPreview | null;
    loading: boolean;
  }>({ item: null, preview: null, loading: false });

  const closeRemoveDialog = React.useCallback(() => {
    setRemoveDialog({ item: null, preview: null, loading: false });
  }, []);

  const beginRemove = React.useCallback(async (item: DocumentLibraryItem) => {
    setRemoveDialog({ item, preview: null, loading: true });
    try {
      const preview = await http<DocumentLibraryDeletionPreview>(
        `/api/document-library/${encodeURIComponent(item.id)}/deletion-preview`,
      );
      setRemoveDialog({ item, preview, loading: false });
    } catch {
      toast.error("Could not verify whether this document can be removed.");
      closeRemoveDialog();
    }
  }, [closeRemoveDialog]);

  const archiveFromDialog = React.useCallback(() => {
    const item = removeDialog.item;
    if (!item) return;
    update.mutate(
      {
        id: item.id,
        input: {
          name: item.name,
          category: item.category ?? "",
          default_description: item.default_description ?? "",
          applies_to_primary: item.applies_to_primary,
          applies_to_secondary: item.applies_to_secondary,
          accepted_formats: item.accepted_formats ?? ["pdf", "jpg", "png", "docx", "xlsx"],
          max_size_mb: item.max_size_mb,
          tags: item.tags ?? [],
          status: "archived",
          position: item.position,
        },
      },
      {
        onSuccess: () => {
          toast.success("Document archived");
          closeRemoveDialog();
        },
        onError: () => toast.error("Could not archive document"),
      },
    );
  }, [closeRemoveDialog, removeDialog.item, update]);

  const confirmSoftDelete = React.useCallback(() => {
    const item = removeDialog.item;
    const preview = removeDialog.preview;
    if (!item || !preview) return;
    remove.mutate(
      {
        id: item.id,
        confirmHistorical: preview.has_historical_submissions,
      },
      {
        onSuccess: () => {
          toast.success("Document removed from library");
          closeRemoveDialog();
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Could not remove document"),
      },
    );
  }, [closeRemoveDialog, remove, removeDialog.item, removeDialog.preview]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, typeof itemsQuery.data>();
    for (const item of itemsQuery.data ?? []) {
      const key = item.category?.trim() || "Uncategorized";
      const current = map.get(key) ?? [];
      map.set(key, [...current, item]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [itemsQuery.data]);

  const dialogItem = removeDialog.item;
  const dialogPreview = removeDialog.preview;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Documents</h2>
        <p className="text-muted-foreground text-sm">
          Master library used by templates and request setup.
        </p>
      </div>

      {canEdit ? (
        <div className="space-y-3 rounded-md border p-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[220px] flex-1 space-y-1">
              <p className="text-xs font-medium">Document name</p>
              <Input value={draftName} onChange={(e) => setDraftName(e.target.value)} />
            </div>
            <div className="min-w-[180px] flex-1 space-y-1">
              <p className="text-xs font-medium">Category</p>
              <Select value={draftCategory || undefined} onValueChange={setDraftCategory}>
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
            </div>
            <Button
              type="button"
              onClick={() =>
                create.mutate(
                  {
                    name: draftName,
                    category: draftCategory,
                    default_description: "",
                    applies_to_primary: true,
                    applies_to_secondary: false,
                    accepted_formats: ["pdf", "jpg", "png", "docx", "xlsx"],
                    max_size_mb: 20,
                    status: "active",
                  },
                  {
                    onSuccess: () => {
                      toast.success("Added document to library");
                      setDraftName("");
                      setDraftCategory("");
                    },
                    onError: () => toast.error("Could not add document"),
                  },
                )
              }
              disabled={!draftName.trim() || !draftCategory.trim() || create.isPending}
            >
              <Plus className="size-4" />
              Add
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog open={dialogItem !== null} onOpenChange={(open) => !open && closeRemoveDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remove library document</DialogTitle>
            <DialogDescription>
              {dialogItem ? (
                <span className="text-foreground font-medium">{dialogItem.name}</span>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          {removeDialog.loading ? (
            <p className="text-muted-foreground text-sm">Checking usage…</p>
          ) : dialogPreview?.blocked_by_active_requests ? (
            <div className="space-y-3 text-sm">
              <p>
                You cannot delete this document because it is currently used in active requests. You
                can archive it instead. Existing requests will continue, but no new requests can use
                this document.
              </p>
            </div>
          ) : dialogPreview?.has_historical_submissions ? (
            <p className="text-sm">
              This document has historical submissions. Deleting it will{" "}
              <span className="font-medium">not</span> remove previously uploaded files or records.
            </p>
          ) : (
            <p className="text-sm">
              This document is not referenced by active requests. It will be removed from new
              templates and request setup; existing requests are unchanged.
            </p>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={closeRemoveDialog}>
              Cancel
            </Button>
            {dialogPreview?.blocked_by_active_requests ? (
              <Button
                type="button"
                onClick={archiveFromDialog}
                disabled={update.isPending || !canEdit}
              >
                Archive instead
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                onClick={confirmSoftDelete}
                disabled={
                  removeDialog.loading ||
                  remove.isPending ||
                  !dialogPreview?.can_soft_delete ||
                  !canRemoveLibraryItem
                }
              >
                Remove from library
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="space-y-3">
        {grouped.map(([category, items]) => (
          <section key={category} className="rounded-md border">
            <header className="bg-muted/30 px-3 py-2 text-sm font-medium">{category}</header>
            <div className="space-y-2 p-3">
              {(items ?? []).map((item) => (
                <div key={item.id} className="rounded-md border p-3">
                  {(() => {
                    const edited = edits[item.id] ?? {
                      name: item.name,
                      description: item.default_description ?? "",
                      category: item.category ?? "",
                    };
                    return (
                      <>
                        <div className="grid gap-2 md:grid-cols-[1fr_220px_auto]">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <Input
                              value={edited.name}
                              disabled={!canEdit || item.status === "archived"}
                              onChange={(e) =>
                                setEdits((prev) => ({
                                  ...prev,
                                  [item.id]: { ...edited, name: e.target.value },
                                }))
                              }
                            />
                            {item.status === "archived" ? (
                              <Badge variant="secondary">Archived</Badge>
                            ) : null}
                          </div>
                          <Select
                            value={edited.category || undefined}
                            onValueChange={(value) =>
                              setEdits((prev) => ({
                                ...prev,
                                [item.id]: { ...edited, category: value },
                              }))
                            }
                            disabled={!canEdit || item.status === "archived"}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                            <SelectContent>
                              {(categoriesQuery.data ?? []).map((categoryOption) => (
                                <SelectItem key={categoryOption.id} value={categoryOption.name}>
                                  {categoryOption.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {canRemoveLibraryItem ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              type="button"
                              onClick={() => beginRemove(item)}
                              aria-label={`Remove ${item.name}`}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          ) : null}
                        </div>
                        <Textarea
                          className="mt-2"
                          rows={2}
                          value={edited.description}
                          disabled={!canEdit || item.status === "archived"}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              [item.id]: { ...edited, description: e.target.value },
                            }))
                          }
                        />
                        {canEdit ? (
                          <div className="mt-2 flex flex-wrap justify-end gap-2">
                            {item.status === "archived" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                type="button"
                                onClick={() =>
                                  update.mutate(
                                    {
                                      id: item.id,
                                      input: {
                                        name: item.name,
                                        category: item.category ?? "",
                                        default_description: item.default_description ?? "",
                                        applies_to_primary: item.applies_to_primary,
                                        applies_to_secondary: item.applies_to_secondary,
                                        accepted_formats:
                                          item.accepted_formats ?? [
                                            "pdf",
                                            "jpg",
                                            "png",
                                            "docx",
                                            "xlsx",
                                          ],
                                        max_size_mb: item.max_size_mb,
                                        tags: item.tags ?? [],
                                        status: "active",
                                        position: item.position,
                                      },
                                    },
                                    {
                                      onSuccess: () => toast.success("Document restored"),
                                    },
                                  )
                                }
                              >
                                Restore
                              </Button>
                            ) : null}
                            <Button
                              size="sm"
                              variant="secondary"
                              type="button"
                              disabled={item.status === "archived"}
                              onClick={() =>
                                update.mutate(
                                  {
                                    id: item.id,
                                    input: {
                                      name: edited.name,
                                      category: edited.category,
                                      default_description: edited.description,
                                      applies_to_primary: item.applies_to_primary,
                                      applies_to_secondary: item.applies_to_secondary,
                                      accepted_formats:
                                        item.accepted_formats ?? [
                                          "pdf",
                                          "jpg",
                                          "png",
                                          "docx",
                                          "xlsx",
                                        ],
                                      max_size_mb: item.max_size_mb,
                                      tags: item.tags ?? [],
                                      status: item.status === "archived" ? "archived" : "active",
                                      position: item.position,
                                    },
                                  },
                                  {
                                    onSuccess: () => toast.success("Changes saved"),
                                  },
                                )
                              }
                            >
                              <Save className="size-4" />
                              Save
                            </Button>
                          </div>
                        ) : null}
                      </>
                    );
                  })()}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      {itemsQuery.isLoading ? (
        <p className="text-muted-foreground text-sm">Loading library…</p>
      ) : null}
      {itemsQuery.isError ? (
        <p className="text-destructive text-sm">Could not load library.</p>
      ) : null}
    </div>
  );
}
