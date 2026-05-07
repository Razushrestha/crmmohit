"use client";

import * as React from "react";
import { ImageIcon, Loader2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { http, httpFormMultipartPost } from "@/lib/api/http";
import type {
  SupportTicketAttachment,
  SupportTicketAttachmentDownload,
} from "@/lib/api/schemas/support";

const FILE_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,application/pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type TenantAttachmentPickerVariant = "draft" | "ticket";

export function SupportTicketAttachmentPicker({
  variant,
  ticketId,
  pending,
  onPendingChange,
  disabled,
}: {
  variant: TenantAttachmentPickerVariant;
  ticketId?: string | null;
  pending: SupportTicketAttachment[];
  onPendingChange: (next: SupportTicketAttachment[]) => void;
  disabled?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);

  const onPickFiles = async (list: FileList | null) => {
    if (!list?.length || disabled || busy) return;
    const files = Array.from(list);
    setBusy(true);
    try {
      const next = [...pending];
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        if (variant === "ticket" && ticketId) {
          fd.append("ticket_uuid", ticketId);
        }

        const stored = await httpFormMultipartPost<SupportTicketAttachment>(
          "/api/support/tickets/attachments/upload",
          fd,
        );

        next.push(stored);
      }
      onPendingChange(next);
    } catch {
      toast.error("Could not upload attachment. Check file type and size.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const removeAt = (index: number) => {
    onPendingChange(pending.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={FILE_ACCEPT}
        className="hidden"
        onChange={(event) => void onPickFiles(event.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || busy || pending.length >= 10}
        onClick={() => inputRef.current?.click()}
        className="gap-1"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
        Attach files
      </Button>
      {pending.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {pending.map((item, index) => (
            <Badge key={`${item.storage_path}-${index}`} variant="secondary" className="gap-1 pr-1">
              <span className="max-w-[200px] truncate">{item.filename}</span>
              <button
                type="button"
                className="hover:bg-muted rounded p-0.5"
                aria-label={`Remove ${item.filename}`}
                onClick={() => removeAt(index)}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function SupportTicketAttachmentViewer({
  ticketId,
  attachments,
}: {
  ticketId: string;
  attachments: SupportTicketAttachment[];
}) {
  const [urls, setUrls] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    let cancelled = false;
    const images = attachments.filter((a) => a.mime_type.startsWith("image/"));

    async function run() {
      const entries: Record<string, string> = {};
      await Promise.all(
        images.map(async (att) => {
          try {
            const path = `/api/support/tickets/${ticketId}/attachments/download-url?storage_path=${encodeURIComponent(att.storage_path)}`;
            const data = await http<SupportTicketAttachmentDownload>(path);
            entries[att.storage_path] = data.url;
          } catch {
            /* skip broken previews */
          }
        }),
      );
      if (!cancelled) setUrls((prev) => ({ ...prev, ...entries }));
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [ticketId, attachments]);

  const openFile = async (att: SupportTicketAttachment) => {
    try {
      const path = `/api/support/tickets/${ticketId}/attachments/download-url?storage_path=${encodeURIComponent(att.storage_path)}`;
      const data = await http<SupportTicketAttachmentDownload>(path);
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Could not open attachment.");
    }
  };

  if (attachments.length === 0) return null;

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-2">
        {attachments.map((att) => {
          const src = urls[att.storage_path];
          if (att.mime_type.startsWith("image/") && src) {
            return (
              <button
                key={att.storage_path}
                type="button"
                className="block overflow-hidden rounded-lg border focus:outline-none focus:ring-2 focus:ring-violet-400"
                onClick={() => void openFile(att)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={att.filename} className="max-h-40 max-w-[220px] object-contain" />
              </button>
            );
          }
          return (
            <Button
              key={att.storage_path}
              type="button"
              variant="secondary"
              size="sm"
              className="max-w-[240px] justify-start gap-1 truncate"
              onClick={() => void openFile(att)}
            >
              <ImageIcon className="size-4 shrink-0 opacity-70" />
              <span className="truncate">{att.filename}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
