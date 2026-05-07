"use client";

import * as React from "react";

import { putToPresignedUrl } from "@/lib/presigned-xhr-upload";
import { http } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import type {
  DocumentFile,
  PresignedUploadResult,
} from "@/lib/api/schemas/requests";

export type UploadStage =
  | "idle"
  | "requesting"
  | "uploading"
  | "finalising"
  | "done"
  | "error";

export type UploadState = {
  stage: UploadStage;
  progress: number;
  file: File | null;
  error: string | null;
  result: DocumentFile | null;
};

/**
 * Orchestrates the presigned-PUT upload flow for a single document:
 *
 *   1) Ask BFF for a presigned URL (`POST /api/documents/{uuid}/upload-url`)
 *   2) PUT the file bytes directly to R2, tracking progress via XHR
 *   3) Tell the BFF we finished (`POST /api/documents/{uuid}/files`)
 *   4) Backend persists the DocumentFile row & bumps the document state
 *
 * The hook exposes `start(file)` for the caller and keeps a small state
 * machine for the UI. It is intentionally self-contained so it can be
 * reused for future applicant-facing upload flows.
 */
export function useDocumentUpload(documentUuid: string, onSuccess?: () => void) {
  const [state, setState] = React.useState<UploadState>({
    stage: "idle",
    progress: 0,
    file: null,
    error: null,
    result: null,
  });

  const xhrRef = React.useRef<XMLHttpRequest | null>(null);

  const reset = React.useCallback(() => {
    xhrRef.current?.abort();
    xhrRef.current = null;
    setState({
      stage: "idle",
      progress: 0,
      file: null,
      error: null,
      result: null,
    });
  }, []);

  const start = React.useCallback(
    async (file: File) => {
      setState({
        stage: "requesting",
        progress: 0,
        file,
        error: null,
        result: null,
      });

      try {
        const presigned = await http<PresignedUploadResult>(
          `/api/documents/${documentUuid}/upload-url`,
          {
            method: "POST",
            body: {
              filename: file.name,
              content_type: file.type || "application/octet-stream",
              size_bytes: file.size,
            },
          },
        );

        setState((prev) => ({ ...prev, stage: "uploading", progress: 0 }));

        await putToPresignedUrl({
          presigned,
          file,
          onProgress: (pct) =>
            setState((prev) =>
              prev.stage === "uploading" ? { ...prev, progress: pct } : prev,
            ),
          attachXhr: (xhr) => {
            xhrRef.current = xhr;
          },
        });

        setState((prev) => ({ ...prev, stage: "finalising" }));

        const finalised = await http<DocumentFile>(
          `/api/documents/${documentUuid}/files`,
          {
            method: "POST",
            body: {
              storage_path: presigned.storage_path,
              filename: file.name,
              mime_type: file.type || "application/octet-stream",
              size_bytes: file.size,
            },
          },
        );

        setState({
          stage: "done",
          progress: 100,
          file,
          error: null,
          result: finalised,
        });
        onSuccess?.();
      } catch (error) {
        const message =
          error instanceof ApiError
            ? error.message
            : error instanceof Error
              ? error.message
              : "Upload failed.";
        setState((prev) => ({
          ...prev,
          stage: "error",
          error: message,
        }));
      }
    },
    [documentUuid, onSuccess],
  );

  return { state, start, reset };
}
