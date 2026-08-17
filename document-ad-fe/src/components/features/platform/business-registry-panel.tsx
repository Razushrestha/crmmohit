"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  archiveBlueprintIndustryModalAction,
  createDocumentBlueprintIndustryFormAction,
  deleteBlueprintIndustryModalAction,
  getBlueprintIndustryTenantUsageAction,
  updateDocumentBlueprintIndustryFormAction,
} from "@/lib/actions/platform";
import type { PlatformIndustry } from "@/lib/api/schemas/platform";

type Props = {
  industries: PlatformIndustry[];
  canManage: boolean;
};

type ModalState =
  | { kind: "idle" }
  | { kind: "confirm_delete"; key: string; label: string }
  | { kind: "blocked_delete"; key: string; label: string; count: number }
  | { kind: "confirm_archive"; key: string; label: string };

export function BusinessRegistryPanel({ industries, canManage }: Props) {
  const router = useRouter();
  const [modal, setModal] = React.useState<ModalState>({ kind: "idle" });
  const [busy, setBusy] = React.useState(false);

  async function onDeleteClick(industry: PlatformIndustry) {
    setBusy(true);
    try {
      const usage = await getBlueprintIndustryTenantUsageAction(industry.key);
      if (!usage.ok) {
        toast.error(usage.error);
        return;
      }
      if (!usage.can_delete) {
        setModal({
          kind: "blocked_delete",
          key: industry.key,
          label: industry.label,
          count: usage.blocking_tenant_count,
        });
        return;
      }
      setModal({
        kind: "confirm_delete",
        key: industry.key,
        label: industry.label,
      });
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (modal.kind !== "confirm_delete") return;
    setBusy(true);
    try {
      const result = await deleteBlueprintIndustryModalAction(modal.key);
      if (!result.ok) {
        if (result.code === "CATEGORY_IN_USE") {
          setModal({
            kind: "blocked_delete",
            key: modal.key,
            label: modal.label,
            count: result.tenantCount ?? 0,
          });
          return;
        }
        toast.error(result.message);
        return;
      }
      toast.success("Business category deleted.");
      setModal({ kind: "idle" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function confirmArchive() {
    if (modal.kind !== "confirm_archive") return;
    setBusy(true);
    try {
      const result = await archiveBlueprintIndustryModalAction(modal.key);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success("Category archived.");
      setModal({ kind: "idle" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Business registry</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {industries.map((industry) => {
            const archived = industry.status === "archived";
            return (
              <div
                key={industry.id}
                className="space-y-2 rounded-md border px-3 py-3 text-sm"
              >
                {canManage ? (
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-[1.2fr_0.8fr_auto]">
                    <form
                      action={updateDocumentBlueprintIndustryFormAction}
                      className="contents"
                    >
                      <input type="hidden" name="industry" value={industry.key} />
                      <input
                        name="label"
                        defaultValue={industry.label}
                        readOnly={archived}
                        className="border-input h-9 rounded-md border px-3 text-sm read-only:bg-muted/60"
                        required
                      />
                      <select
                        name="status"
                        defaultValue={industry.status}
                        disabled={archived}
                        className="border-input h-9 rounded-md border px-3 text-sm disabled:opacity-70"
                      >
                        <option value="active">Active</option>
                        <option value="archived">Archived</option>
                      </select>
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        disabled={archived}
                      >
                        <Save className="mr-1 size-4" aria-hidden />
                        Save
                      </Button>
                    </form>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{industry.label}</p>
                    {archived ? (
                      <Badge variant="secondary">Archived</Badge>
                    ) : (
                      <Badge variant="success">Active</Badge>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-1 text-xs text-slate-500">
                    <p>Key: {industry.key}</p>
                    <p>{industry.template_count} templates</p>
                  </div>
                  {canManage ? (
                    <div className="flex flex-wrap justify-end gap-2">
                      {!archived ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() =>
                            setModal({
                              kind: "confirm_archive",
                              key: industry.key,
                              label: industry.label,
                            })
                          }
                        >
                          <Archive className="mr-1 size-4" aria-hidden />
                          Archive
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={busy}
                        onClick={() => void onDeleteClick(industry)}
                      >
                        <Trash2 className="mr-1 size-4" aria-hidden />
                        Delete
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create business</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              action={createDocumentBlueprintIndustryFormAction}
              className="grid gap-2 md:grid-cols-3"
            >
              <input
                name="label"
                className="border-input h-9 rounded-md border px-3 text-sm"
                placeholder="Business label (e.g. Mortgage)"
                required
              />
              <input
                name="key"
                className="border-input h-9 rounded-md border px-3 text-sm"
                placeholder="Key (optional, e.g. mortgage)"
              />
              <Button type="submit">
                <Plus className="mr-1 size-4" aria-hidden />
                Add business
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Dialog
        open={modal.kind === "confirm_delete"}
        onOpenChange={(open) => !open && setModal({ kind: "idle" })}
      >
        <DialogContent showCloseButton>
          <DialogHeader>
            <DialogTitle>Delete Business Category</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this category? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setModal({ kind: "idle" })}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => void confirmDelete()}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={modal.kind === "blocked_delete"}
        onOpenChange={(open) => !open && setModal({ kind: "idle" })}
      >
        <DialogContent showCloseButton>
          <DialogHeader>
            <DialogTitle>Cannot Delete Category</DialogTitle>
            <DialogDescription>
              {modal.kind === "blocked_delete"
                ? `This category is currently assigned to ${modal.count} tenant(s). You must reassign or remove them before deleting this category.`
                : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
            {modal.kind === "blocked_delete" ? (
              <Button type="button" variant="secondary" asChild>
                <Link href={`/organizations?business_type=${encodeURIComponent(modal.key)}`}>
                  View Tenants
                </Link>
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => setModal({ kind: "idle" })}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={modal.kind === "confirm_archive"}
        onOpenChange={(open) => !open && setModal({ kind: "idle" })}
      >
        <DialogContent showCloseButton>
          <DialogHeader>
            <DialogTitle>Archive Category</DialogTitle>
            <DialogDescription>
              This category is currently in use. You can archive it to prevent new assignments while
              keeping existing data intact.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setModal({ kind: "idle" })}>
              Cancel
            </Button>
            <Button type="button" disabled={busy} onClick={() => void confirmArchive()}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
