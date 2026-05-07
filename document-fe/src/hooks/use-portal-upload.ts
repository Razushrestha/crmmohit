"use client";

import * as React from "react";

import { http } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import type {
  DocumentFile,
  PresignedUploadResult,
} from "@/lib/api/schemas/requests";

import { putToPresignedUrl } from "@/lib/presigned-xhr-upload";

import { portalHeaders } from "./use-portal-token";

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
 * Portal variant of {@link useDocumentUpload}. Identical state machine and
 * two-phase flow, but calls the applicant-scoped BFF routes and forwards
 * the short-lived portal token via `X-Portal-Token`.
 *
 * We intentionally duplicate rather than parameterise the internal hook
 * so that the portal bundle cannot accidentally import session-bound
 * broker endpoints.
 */
export function usePortalUpload(
  requestUuid: string,
  documentUuid: string,
  token: string | null,
  onSuccess?: () => void,
) {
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
      if (!token) {
        setState((prev) => ({
          ...prev,
          stage: "error",
          error: "Your secure link has expired. Ask your broker to resend it.",
        }));
        return;
      }

      setState({
        stage: "requesting",
        progress: 0,
        file,
        error: null,
        result: null,
      });

      try {
        const presigned = await http<PresignedUploadResult>(
          `/api/portal/requests/${requestUuid}/documents/${documentUuid}/upload-url`,
          {
            method: "POST",
            headers: portalHeaders(token),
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
          `/api/portal/requests/${requestUuid}/documents/${documentUuid}/files`,
          {
            method: "POST",
            headers: portalHeaders(token),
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
    [documentUuid, onSuccess, requestUuid, token],
  );

  return { state, start, reset };
}
