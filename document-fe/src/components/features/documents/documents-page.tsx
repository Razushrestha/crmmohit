"use client";

import { Download, ExternalLink, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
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
import {
  useClearDocumentSubmission,
  useRequestsAllPages,
} from "@/hooks/use-requests";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";
import type { AuthUser } from "@/lib/api/schemas/auth";
import type {
  DocumentRequest,
  FileDownloadUrlResult,
} from "@/lib/api/schemas/requests";
import { AppPermission, userHasPermission } from "@/lib/permissions";

type DocRow = {
  requestId: string;
  applicant: string;
  name: string;
  status: string;
  documentId: string;
  activeFile:
    | {
        virus_scan_status: string;
        filename: string;
      }
    | undefined;
};

function rowsFromRequest(request: DocumentRequest): DocRow[] {
  const out: DocRow[] = [];
  for (const d of request.documents ?? []) {
    const af = d.active_file;
    out.push({
      requestId: request.id,
      applicant: request.primary_applicant.name,
      name: d.name,
      status: d.status,
      documentId: d.id,
      activeFile:
        af === null || af === undefined
          ? undefined
          : {
              virus_scan_status: af.virus_scan_status,
              filename: af.filename,
            },
    });
  }
  return out;
}

async function fetchDownloadUrl(
  documentUuid: string,
  disposition?: "attachment",
): Promise<string> {
  const qs = disposition === "attachment" ? "?disposition=attachment" : "";
  const { url } = await http<FileDownloadUrlResult>(
    `/api/documents/${documentUuid}/download-url${qs}`,
  );
  return url;
}

export function DocumentsPage({ user }: { user: AuthUser }) {
  const query = useRequestsAllPages({ state: "all", per_page: 100 });
  const clearSubmission = useClearDocumentSubmission();

  const rows = React.useMemo(() => {
    const out: DocRow[] = [];
    for (const r of query.data ?? []) {
      out.push(...rowsFromRequest(r));
    }
    return out;
  }, [query.data]);

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [openingId, setOpeningId] = React.useState<string | null>(null);
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = React.useState(false);

  const canRemoveUploads = userHasPermission(user, AppPermission.DocumentsDelete);

  const selectableRows = React.useMemo(
    () => rows.filter((r) => Boolean(r.activeFile)),
    [rows],
  );
  const selectableIdsList = React.useMemo(
    () => selectableRows.map((r) => r.documentId),
    [selectableRows],
  );

  const selectedWithFile = React.useMemo(
    () => selectableRows.filter((r) => selectedIds.has(r.documentId)),
    [selectableRows, selectedIds],
  );

  const allSelectableSelected =
    selectableIdsList.length > 0 &&
    selectableIdsList.every((id) => selectedIds.has(id));
  const someSelected =
    selectableIdsList.some((id) => selectedIds.has(id)) &&
    !allSelectableSelected;

  React.useEffect(() => {
    setSelectedIds((prev) => {
      const allowed = new Set(selectableIdsList);
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (allowed.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [selectableIdsList]);

  function virusOk(row: DocRow): boolean {
    return row.activeFile?.virus_scan_status !== "infected";
  }

  function canView(row: DocRow): boolean {
    return Boolean(row.activeFile) && virusOk(row);
  }

  function canAttachmentDownload(row: DocRow): boolean {
    return (
      row.status === "approved"
      && Boolean(row.activeFile)
      && virusOk(row)
    );
  }

  function toggleSelectAll(): void {
    if (allSelectableSelected) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(selectableIdsList));
  }

  function toggleRow(id: string): void {
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function openDocument(documentId: string): Promise<void> {
    setOpeningId(documentId);
    try {
      const url = await fetchDownloadUrl(documentId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Could not open the document.",
      );
    } finally {
      setOpeningId(null);
    }
  }

  async function downloadRow(documentId: string): Promise<void> {
    setDownloadingId(documentId);
    try {
      const url = await fetchDownloadUrl(documentId, "attachment");
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Could not start the document download.",
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function bulkDownload(): Promise<void> {
    const targets = selectedWithFile.filter((r) => canAttachmentDownload(r));
    if (targets.length === 0) {
      toast.message(
        "No selected rows are approved downloads yet (or files are blocked).",
      );
      return;
    }
    setBulkBusy(true);
    try {
      for (const r of targets) {
        const url = await fetchDownloadUrl(r.documentId, "attachment");
        window.open(url, "_blank", "noopener,noreferrer");
        await new Promise((res) => setTimeout(res, 400));
      }
      toast.success(`Started download for ${targets.length} file(s).`);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Bulk download stopped due to an error.",
      );
    } finally {
      setBulkBusy(false);
    }
  }

  async function bulkRemoveConfirmed(): Promise<void> {
    const targets = selectedWithFile.filter(() => true);
    if (targets.length === 0) return;
    setBulkBusy(true);
    try {
      for (const r of targets) {
        await clearSubmission.mutateAsync(r.documentId);
      }
      toast.success(`Removed uploads from ${targets.length} checklist item(s).`);
      setSelectedIds(new Set());
      setDeleteDialogOpen(false);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Could not remove one or more uploads.",
      );
    } finally {
      setBulkBusy(false);
    }
  }

  const bulkDownloadableCount = selectedWithFile.filter((r) =>
    canAttachmentDownload(r),
  ).length;

  const isLoading = query.isPending || query.isFetching;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
          <p className="text-muted-foreground text-sm">
            All documents uploaded by applicants across your organisation&apos;s
            requests.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={
              bulkBusy
              || bulkDownloadableCount === 0
              || selectedWithFile.length === 0
            }
            onClick={() => void bulkDownload()}
          >
            {bulkBusy ? (
              <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
            ) : (
              <Download className="mr-2 size-4" aria-hidden />
            )}
            Download selected ({bulkDownloadableCount})
          </Button>
          {canRemoveUploads ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={
                bulkBusy || selectedWithFile.length === 0
              }
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 className="mr-2 size-4" aria-hidden />
              Remove uploads ({selectedWithFile.length})
            </Button>
          ) : null}
        </div>
      </header>

      <section className="overflow-x-auto rounded-md border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/30 border-b">
            <tr>
              <th className="w-10 p-3">
                <Checkbox
                  checked={
                    someSelected
                      ? "indeterminate"
                      : allSelectableSelected
                  }
                  disabled={selectableIdsList.length === 0 || isLoading}
                  onCheckedChange={() => toggleSelectAll()}
                  aria-label="Select all documents with uploads"
                />
              </th>
              <th className="p-3">Applicant</th>
              <th className="p-3">Document</th>
              <th className="p-3">Status</th>
              <th className="p-3">Request</th>
              <th className="p-3">View file</th>
              <th className="p-3 text-right">Download</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td className="text-muted-foreground p-8 text-center" colSpan={7}>
                  <Loader2
                    className="inline-block size-6 animate-spin opacity-60"
                    aria-hidden
                  />
                  <span className="sr-only">Loading documents…</span>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td className="text-muted-foreground p-4" colSpan={7}>
                  No documents yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const hasFile = Boolean(r.activeFile);
                const checked = selectedIds.has(r.documentId);
                return (
                  <tr key={r.documentId} className="border-b last:border-0">
                    <td className="p-3">
                      <Checkbox
                        checked={checked}
                        disabled={!hasFile}
                        onCheckedChange={() => toggleRow(r.documentId)}
                        aria-label={`Select ${r.name}`}
                      />
                    </td>
                    <td className="p-3">{r.applicant}</td>
                    <td className="p-3">{r.name}</td>
                    <td className="p-3">
                      <span className="bg-muted rounded px-2 py-0.5 font-mono text-xs">
                        {r.status}
                      </span>
                      {!virusOk(r) ? (
                        <span className="text-destructive ml-2 text-xs">
                          Blocked (scan)
                        </span>
                      ) : null}
                    </td>
                    <td className="p-3">
                      <Link
                        className="text-primary inline-flex items-center gap-1 underline-offset-4 hover:underline"
                        href={`/requests/${r.requestId}`}
                      >
                        Open request
                        <ExternalLink className="size-3.5 opacity-70" aria-hidden />
                      </Link>
                    </td>
                    <td className="p-3">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2"
                        disabled={!canView(r) || openingId === r.documentId}
                        onClick={() => void openDocument(r.documentId)}
                      >
                        {openingId === r.documentId ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                        ) : (
                          "View"
                        )}
                      </Button>
                    </td>
                    <td className="p-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          !canAttachmentDownload(r)
                          || downloadingId === r.documentId
                        }
                        title={
                          canAttachmentDownload(r)
                            ? "Download approved file"
                            : "Download is available once the document is approved and scanned clean."
                        }
                        onClick={() => void downloadRow(r.documentId)}
                      >
                        {downloadingId === r.documentId ? (
                          <Loader2 aria-hidden className="size-4 animate-spin" />
                        ) : (
                          <Download aria-hidden className="size-4" />
                        )}
                        Download
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove uploaded files?</DialogTitle>
            <DialogDescription>
              This deletes stored files for {selectedWithFile.length} selected
              checklist item(s) and resets each line to{" "}
              <span className="font-medium">requested</span>. Applicants can
              upload again from the portal.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={bulkBusy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={bulkBusy || selectedWithFile.length === 0}
              onClick={() => void bulkRemoveConfirmed()}
            >
              {bulkBusy ? (
                <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
              ) : null}
              Confirm removal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
