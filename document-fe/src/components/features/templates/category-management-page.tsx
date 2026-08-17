"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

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
  useCreateDocumentCategory,
  useDeleteDocumentCategory,
  useDocumentCategories,
} from "@/hooks/use-document-categories";
import { ApiError } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/api/schemas/auth";

type Props = { user: AuthUser };

export function CategoryManagementPage({ user }: Props) {
  const canCreate = user.roles.includes("admin") || user.roles.includes("broker");
  const canDelete = user.roles.includes("admin");
  const categoriesQuery = useDocumentCategories({ status: "active" });
  const createCategory = useCreateDocumentCategory();
  const deleteCategory = useDeleteDocumentCategory();

  const [draftName, setDraftName] = React.useState("");
  const [toDelete, setToDelete] = React.useState<{ id: string; name: string } | null>(null);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Categories</h2>
        <p className="text-muted-foreground text-sm">
          Create and manage document categories before adding library documents.
        </p>
      </div>

      {canCreate ? (
        <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
          <div className="min-w-[220px] flex-1 space-y-1">
            <p className="text-xs font-medium">Category name</p>
            <Input
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="e.g. Income"
            />
          </div>
          <Button
            type="button"
            onClick={() =>
              createCategory.mutate(
                { name: draftName.trim() },
                {
                  onSuccess: () => {
                    toast.success("Category created");
                    setDraftName("");
                  },
                  onError: (error) => {
                    toast.error(error instanceof ApiError ? error.message : "Could not create category");
                  },
                },
              )
            }
            disabled={!draftName.trim() || createCategory.isPending}
          >
            <Plus className="size-4" />
            Add category
          </Button>
        </div>
      ) : null}

      <div className="rounded-md border">
        <div className="bg-muted/30 grid grid-cols-[1fr_auto_auto] gap-2 px-3 py-2 text-xs font-medium">
          <span>Name</span>
          <span>Linked docs</span>
          <span className="text-right">Action</span>
        </div>
        <div className="divide-y">
          {(categoriesQuery.data ?? []).map((category) => (
            <div
              key={category.id}
              className="grid grid-cols-[1fr_auto_auto] items-center gap-2 px-3 py-2 text-sm"
            >
              <span>{category.name}</span>
              <span className="text-muted-foreground">
                {category.linked_documents_count ?? 0}
              </span>
              <div className="text-right">
                {canDelete ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={(category.linked_documents_count ?? 0) > 0}
                    onClick={() =>
                      setToDelete({ id: category.id, name: category.name })
                    }
                  >
                    <Trash2 className="size-4" />
                    Delete
                  </Button>
                ) : (
                  <span className="text-muted-foreground text-xs">Admin only</span>
                )}
              </div>
            </div>
          ))}
          {(categoriesQuery.data ?? []).length === 0 ? (
            <p className="text-muted-foreground p-4 text-sm">No categories yet.</p>
          ) : null}
        </div>
      </div>
      <p className="text-muted-foreground text-xs">
        Categories with linked documents cannot be deleted.
      </p>

      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete category?</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this category? This works only when no documents are linked.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setToDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!toDelete || deleteCategory.isPending}
              onClick={() => {
                if (!toDelete) return;
                deleteCategory.mutate(toDelete.id, {
                  onSuccess: () => {
                    toast.success("Category deleted");
                    setToDelete(null);
                  },
                  onError: (error) => {
                    toast.error(error instanceof ApiError ? error.message : "Could not delete category");
                  },
                });
              }}
            >
              Delete category
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
