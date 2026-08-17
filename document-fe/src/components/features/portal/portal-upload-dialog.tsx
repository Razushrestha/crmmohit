"use client";

import * as React from "react";
import { useDropzone } from "react-dropzone";
import {
  CheckCircle2,
  FileUp,
  Loader2,
  UploadCloud,
  X,
} from "lucide-react";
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
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { PortalDocument } from "@/lib/api/schemas/portal";
import {
  usePortalUpload,
  type UploadStage,
} from "@/hooks/use-portal-upload";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doc: PortalDocument;
  requestUuid: string;
  token: string;
  onUploaded?: () => void;
};

/**
 * Applicant-facing upload dialog. Mirrors the internal broker flow but
 * hides audit / replacement concepts and speaks in everyday language.
 *
 * Client-side validation (max size + accepted formats) is a UX hint
 * only; the backend re-validates every upload.
 */
export function PortalUploadDialog({
  open,
  onOpenChange,
  doc,
  requestUuid,
  token,
  onUploaded,
}: Props) {
  const upload = usePortalUpload(
    requestUuid,
    doc.id,
    token,
    () => onUploaded?.(),
  );

  const acceptMap = React.useMemo(
    () => buildAccept(doc.accepted_formats),
    [doc.accepted_formats],
  );

  const busy =
    upload.state.stage === "requesting" ||
    upload.state.stage === "uploading" ||
    upload.state.stage === "finalising";

  const dropzone = useDropzone({
    accept: acceptMap,
    maxSize: doc.max_size_mb * 1024 * 1024,
    multiple: false,
    disabled: busy,
    onDropAccepted: async (files) => {
      const file = files[0];
      if (!file) return;
      await upload.start(file);
    },
    onDropRejected: (rejections) => {
      const first = rejections[0]?.errors[0];
      toast.error(first?.message ?? "File rejected.");
    },
  });

  const closeDialog = () => {
    if (busy) return;
    if (upload.state.stage === "done") {
      toast.success(`Uploaded ${upload.state.file?.name ?? "file"}`);
    }
    upload.reset();
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : closeDialog())}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {doc.status === "rejected" ? "Replace — " : "Upload — "}
            {doc.name}
          </DialogTitle>
          <DialogDescription>
            {doc.accepted_formats && doc.accepted_formats.length > 0
              ? doc.accepted_formats.map((f) => f.toUpperCase()).join(", ")
              : "Any document format"}{" "}
            · max {doc.max_size_mb} MB
          </DialogDescription>
        </DialogHeader>

        {doc.reject_reason && upload.state.stage === "idle" ? (
          <div className="text-destructive bg-destructive/5 border-destructive/30 rounded-md border p-3 text-sm">
            <strong>Feedback from your broker:</strong> {doc.reject_reason}
          </div>
        ) : null}

        {upload.state.stage === "done" ? (
          <DoneState result={upload.state.result?.filename ?? "file"} />
        ) : (
          <div
            {...dropzone.getRootProps({
              className: cn(
                "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed p-8 text-center transition-colors",
                dropzone.isDragActive && "border-primary bg-primary/5",
                busy && "cursor-wait opacity-80",
              ),
            })}
          >
            <input {...dropzone.getInputProps()} />
            <UploadCloud aria-hidden className="text-muted-foreground size-8" />
            <p className="text-sm font-medium">
              {dropzone.isDragActive
                ? "Drop to upload"
                : "Drag a file or click to browse"}
            </p>
            <p className="text-muted-foreground text-xs">
              We upload directly to encrypted storage — no copy stays on this
              page.
            </p>
          </div>
        )}

        {upload.state.file && upload.state.stage !== "done" ? (
          <ProgressStrip
            filename={upload.state.file.name}
            stage={upload.state.stage}
            progress={upload.state.progress}
            error={upload.state.error}
          />
        ) : null}

        <DialogFooter>
          {upload.state.stage === "error" ? (
            <Button variant="ghost" onClick={upload.reset}>
              Try again
            </Button>
          ) : null}
          <Button variant="ghost" onClick={closeDialog}>
            {upload.state.stage === "done" ? "Close" : "Cancel"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProgressStrip({
  filename,
  stage,
  progress,
  error,
}: {
  filename: string;
  stage: UploadStage;
  progress: number;
  error: string | null;
}) {
  const status = stageLabel(stage);
  return (
    <div className="rounded-md border p-3">
      <div className="flex items-center gap-2">
        <FileUp aria-hidden className="text-muted-foreground size-4" />
        <span className="min-w-0 flex-1 truncate text-sm">{filename}</span>
        {stage === "error" ? (
          <span className="text-destructive flex items-center gap-1 text-xs">
            <X aria-hidden className="size-3" />
            Failed
          </span>
        ) : (
          <span className="text-muted-foreground flex items-center gap-1 text-xs">
            {(stage === "requesting" ||
              stage === "uploading" ||
              stage === "finalising") && (
              <Loader2 aria-hidden className="size-3 animate-spin" />
            )}
            {status}
          </span>
        )}
      </div>
      {stage === "uploading" ? (
        <div className="mt-2 space-y-1">
          <Progress value={progress} />
          <p className="text-muted-foreground text-xs">{progress}%</p>
        </div>
      ) : null}
      {stage === "error" && error ? (
        <p className="text-destructive mt-1 text-xs">{error}</p>
      ) : null}
    </div>
  );
}

function DoneState({ result }: { result: string }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-emerald-500/30 bg-emerald-500/5 p-4">
      <CheckCircle2 aria-hidden className="size-5 text-emerald-500" />
      <div>
        <p className="text-sm font-medium">Uploaded {result}</p>
        <p className="text-muted-foreground text-xs">
          Your broker will review this shortly. You can close this window.
        </p>
      </div>
    </div>
  );
}

function stageLabel(stage: UploadStage): string {
  switch (stage) {
    case "requesting":
      return "Preparing";
    case "uploading":
      return "Uploading";
    case "finalising":
      return "Finalising";
    case "done":
      return "Done";
    default:
      return "";
  }
}

function buildAccept(
  formats: readonly string[] | null | undefined,
): Record<string, string[]> {
  if (!formats || formats.length === 0) return {};
  const map: Record<string, string[]> = {};
  const MIME: Record<string, string> = {
    pdf: "application/pdf",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    heic: "image/heic",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  for (const ext of formats) {
    const key = ext.toLowerCase();
    const mime = MIME[key];
    if (!mime) continue;
    if (!map[mime]) map[mime] = [];
    map[mime].push(`.${key}`);
  }
  return map;
}
