"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileSearch,
  FileWarning,
  Loader2,
  Upload,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  PortalDocument,
  PortalDocumentStatus,
} from "@/lib/api/schemas/portal";
import { portalKeys } from "@/hooks/use-portal-request";
import { portalHeaders } from "@/hooks/use-portal-token";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";
import type { FileDownloadUrlResult } from "@/lib/api/schemas/requests";
import { toast } from "sonner";

import { PortalUploadDialog } from "./portal-upload-dialog";

type Props = {
  requestUuid: string;
  documents: readonly PortalDocument[];
  token: string;
  /** Broker staff preview: view and download only. */
  readOnly?: boolean;
  /** Org policy + past due: block uploads and mark-unavailable for applicants. */
  submissionBlockedAfterDue?: boolean;
};

/**
 * Checklist of documents the applicant has to submit. Documents are
 * grouped so required items surface first, followed by completed ones
 * and any optional extras. Each row opens a scoped upload dialog.
 */
export function PortalDocumentList({
  requestUuid,
  documents,
  token,
  readOnly = false,
  submissionBlockedAfterDue = false,
}: Props) {
  const { needsAttention, outstanding, completed, optional } =
    partition(documents);

  return (
    <div className="space-y-4">
      {needsAttention.length > 0 ? (
        <Card className="border-red-200/60 bg-red-50/35 shadow-sm">
          <CardHeader className="gap-1.5">
            <CardTitle className="text-base">Needs your attention</CardTitle>
            <CardDescription>
              Your broker has left feedback. Upload a new file to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {needsAttention.map((doc) => (
              <PortalDocumentRow
                key={doc.id}
                doc={doc}
                requestUuid={requestUuid}
                token={token}
                readOnly={readOnly}
                submissionBlockedAfterDue={submissionBlockedAfterDue}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {outstanding.length > 0 ? (
        <Card className="border-brand-200/60 bg-brand-50/25 shadow-sm">
          <CardHeader className="gap-1.5">
            <CardTitle className="text-base">What we need from you</CardTitle>
            <CardDescription>
              Upload the following documents. You can come back later — your
              progress is saved.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {outstanding.map((doc) => (
              <PortalDocumentRow
                key={doc.id}
                doc={doc}
                requestUuid={requestUuid}
                token={token}
                readOnly={readOnly}
                submissionBlockedAfterDue={submissionBlockedAfterDue}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {optional.length > 0 ? (
        <Card className="border-slate-200/70 bg-white/85 shadow-sm">
          <CardHeader className="gap-1.5">
            <CardTitle className="text-base">Optional extras</CardTitle>
            <CardDescription>
              Helpful, but not required to complete your request.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {optional.map((doc) => (
              <PortalDocumentRow
                key={doc.id}
                doc={doc}
                requestUuid={requestUuid}
                token={token}
                readOnly={readOnly}
                submissionBlockedAfterDue={submissionBlockedAfterDue}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {completed.length > 0 ? (
        <Card className="border-emerald-200/70 from-emerald-50/70 via-white to-cyan-50/45 bg-gradient-to-br shadow-sm">
          <CardHeader className="gap-1.5">
            <CardTitle className="text-base">Already submitted</CardTitle>
            <CardDescription>
              Thanks — your broker will review these shortly.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {completed.map((doc) => (
              <PortalDocumentRow
                key={doc.id}
                doc={doc}
                requestUuid={requestUuid}
                token={token}
                readOnly={readOnly}
                submissionBlockedAfterDue={submissionBlockedAfterDue}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {documents.length === 0 ? (
        <Card>
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Your broker hasn&apos;t added any documents to this request yet.
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function PortalDocumentRow({
  doc,
  requestUuid,
  token,
  readOnly = false,
  submissionBlockedAfterDue = false,
}: {
  doc: PortalDocument;
  requestUuid: string;
  token: string;
  readOnly?: boolean;
  submissionBlockedAfterDue?: boolean;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);

  const onUploaded = React.useCallback(() => {
    qc.invalidateQueries({ queryKey: portalKeys.detail(requestUuid) });
  }, [qc, requestUuid]);

  const [viewLoading, setViewLoading] = React.useState(false);
  const canViewFile =
    doc.active_file && doc.active_file.virus_scan_status !== "infected";

  const uploadsLocked = readOnly || submissionBlockedAfterDue;

  const openView = async () => {
    if (!canViewFile) return;
    setViewLoading(true);
    try {
      const { url } = await http<FileDownloadUrlResult>(
        `/api/portal/requests/${requestUuid}/documents/${doc.id}/download-url`,
        { headers: portalHeaders(token) },
      );
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not open file.",
      );
    } finally {
      setViewLoading(false);
    }
  };

  const isUnavailable = doc.status === "not_applicable";
  const needsAction = doc.status === "requested" || doc.status === "rejected";
  const canMarkUnavailable = needsAction;
  const actionLabel =
    doc.status === "rejected"
      ? "Re-upload"
      : doc.active_file
        ? "Replace"
        : "Upload";
  const [marking, setMarking] = React.useState(false);

  const markUnavailable = async () => {
    if (!canMarkUnavailable || marking) return;
    if (
      !window.confirm(
        "Tell your broker you don’t have this document right now? You can still send them a message below if you need to explain.",
      )
    ) {
      return;
    }
    setMarking(true);
    try {
      await http<PortalDocument>(
        `/api/portal/requests/${requestUuid}/documents/${doc.id}/unavailable`,
        { method: "POST", headers: portalHeaders(token), body: {} },
      );
      toast.success("Updated — your broker can see that you don’t have this yet.");
      qc.invalidateQueries({ queryKey: portalKeys.detail(requestUuid) });
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn’t update this item. Please try again.",
      );
    } finally {
      setMarking(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-white/80 bg-gradient-to-r from-white via-white to-slate-50/70 p-3 shadow-[0_8px_18px_rgba(15,23,42,0.06)] sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{doc.name}</span>
          <PortalStatusBadge status={doc.status} />
          {!doc.is_required ? (
            <Badge variant="secondary" className="h-5 text-[10px]">
              Optional
            </Badge>
          ) : null}
          {doc.category ? (
            <span className="rounded-full border border-violet-200/70 bg-violet-100/60 px-2 py-0.5 text-[10px] text-violet-700">
              {doc.category}
            </span>
          ) : null}
        </div>
        {doc.description ? (
          <p className="text-muted-foreground text-xs">{doc.description}</p>
        ) : null}
        <p className="text-muted-foreground text-[11px]">
          {doc.accepted_formats && doc.accepted_formats.length > 0
            ? doc.accepted_formats.map((f) => f.toUpperCase()).join(", ")
            : "Any document format"}
          {" · max "}
          {doc.max_size_mb} MB
        </p>
        {doc.active_file ? (
          <p className="text-muted-foreground text-xs">
            <FileCheck2
              aria-hidden
              className="mr-1 inline-block size-3 align-[-1px]"
            />
            {doc.active_file.filename} ·{" "}
            {formatSize(doc.active_file.size_bytes)}
            {doc.active_file.uploaded_at
              ? ` · ${formatRelative(doc.active_file.uploaded_at)}`
              : ""}
          </p>
        ) : null}
        {doc.reject_reason ? (
          <p className="text-destructive flex gap-1 text-xs">
            <FileWarning aria-hidden className="size-3.5 shrink-0" />
            <span>
              <strong>Feedback from your broker:</strong> {doc.reject_reason}
            </span>
          </p>
        ) : null}
        {isUnavailable ? (
          <p className="text-muted-foreground text-xs">
            You let us know you don’t have this document for now. Your broker
            can see that here.
          </p>
        ) : null}
      </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
        {isUnavailable ? null : (
          <>
            {canViewFile ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void openView()}
                disabled={viewLoading}
              >
                {viewLoading ? (
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                ) : (
                  <ExternalLink aria-hidden className="size-4" />
                )}
                View
              </Button>
            ) : null}
            {!uploadsLocked && canMarkUnavailable ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-muted-foreground"
                disabled={marking}
                onClick={() => void markUnavailable()}
              >
                {marking ? (
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                ) : null}
                I don’t have it now
              </Button>
            ) : null}
            {!uploadsLocked ? (
              <Button
                size="sm"
                variant={needsAction ? "default" : "outline"}
                onClick={() => setOpen(true)}
                className={needsAction ? "shadow-[0_10px_24px_rgba(139,92,246,0.28)]" : ""}
              >
                <Upload aria-hidden />
                {actionLabel}
              </Button>
            ) : null}
          </>
        )}
      </div>

      <PortalUploadDialog
        open={open}
        onOpenChange={setOpen}
        doc={doc}
        requestUuid={requestUuid}
        token={token}
        onUploaded={onUploaded}
      />
    </div>
  );
}

function PortalStatusBadge({ status }: { status: PortalDocumentStatus }) {
  const meta: Record<
    PortalDocumentStatus,
    { label: string; className: string; icon: React.ReactNode }
  > = {
    requested: {
      label: "Needed",
      className: "border-amber-500/40 text-amber-700 bg-amber-500/10",
      icon: <Clock aria-hidden className="size-3" />,
    },
    submitted: {
      label: "Under review",
      className: "border-sky-500/40 text-sky-700 bg-sky-500/10",
      icon: <FileSearch aria-hidden className="size-3" />,
    },
    approved: {
      label: "Approved",
      className: "border-emerald-500/40 text-emerald-700 bg-emerald-500/10",
      icon: <CheckCircle2 aria-hidden className="size-3" />,
    },
    rejected: {
      label: "Re-upload",
      className: "border-destructive/40 text-destructive bg-destructive/10",
      icon: <FileWarning aria-hidden className="size-3" />,
    },
    not_applicable: {
      label: "Not available",
      className: "border-border text-muted-foreground",
      icon: null,
    },
  };
  const m = meta[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${m.className}`}
    >
      {m.icon}
      {m.label}
    </span>
  );
}

function partition(docs: readonly PortalDocument[]) {
  const needsAttention: PortalDocument[] = [];
  const outstanding: PortalDocument[] = [];
  const optional: PortalDocument[] = [];
  const completed: PortalDocument[] = [];
  for (const d of [...docs].sort((a, b) => a.position - b.position)) {
    if (d.status === "rejected") {
      needsAttention.push(d);
      continue;
    }
    if (
      d.status === "approved" ||
      d.status === "submitted" ||
      d.status === "not_applicable"
    ) {
      completed.push(d);
    } else if (!d.is_required) {
      optional.push(d);
    } else {
      outstanding.push(d);
    }
  }
  return { needsAttention, outstanding, optional, completed };
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}
