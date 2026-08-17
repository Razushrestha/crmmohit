import "server-only";

import { z } from "zod";

import { env } from "@/lib/env";
import {
  bareEnvelopeSchema,
  makeEnvelopeSchema,
  type ApiErrorShape,
} from "./envelope";
import { ApiError, apiErrorFromEnvelope } from "./errors";
import {
  portalFinaliseUploadSchema,
  portalIssueUploadSchema,
  portalPresignedResultSchema,
  portalOtpStartInputSchema,
  portalOtpVerifyInputSchema,
  portalConsentInputSchema,
  portalOtpSentResultSchema,
  portalOtpVerifyResultSchema,
  portalConsentResultSchema,
  portalRequestSchema,
  portalStoreCommentInputSchema,
  portalDocumentSchema,
  type PortalFinaliseUploadInput,
  type PortalIssueUploadInput,
  type PortalStoreCommentInput,
} from "./schemas/portal";
import { commentSchema, documentFileSchema, fileDownloadUrlResultSchema } from "./schemas/requests";

/**
 * Server-side HTTP client for the applicant portal.
 *
 * Separate from `apiFetch` because portal requests authenticate via
 * `Authorization: Portal <token>` (not `Bearer`) and are not scoped to
 * a logged-in user session.
 */

type HttpMethod = "GET" | "POST";

type PortalFetchOptions<TResp extends z.ZodTypeAny | undefined> = {
  method?: HttpMethod;
  path: string;
  token: string;
  body?: unknown;
  schema?: TResp;
  timeoutMs?: number;
};

type InferResponse<T extends z.ZodTypeAny | undefined> = T extends z.ZodTypeAny
  ? z.infer<T>
  : unknown;

async function portalFetch<TResp extends z.ZodTypeAny | undefined>(
  options: PortalFetchOptions<TResp>,
): Promise<InferResponse<TResp>> {
  const { method = "GET", path, token, body, schema, timeoutMs } = options;

  const base = env.BACKEND_URL.replace(/\/$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${base}${cleanPath}`;

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    timeoutMs ?? env.BACKEND_TIMEOUT_MS,
  );

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: `Portal ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (cause) {
    if ((cause as Error)?.name === "AbortError") {
      throw new ApiError({
        status: 504,
        code: "upstream_timeout",
        message: "The request took too long to complete. Please try again.",
      });
    }
    throw new ApiError({
      status: 502,
      code: "upstream_unreachable",
      message: "Unable to reach the SmartDocs service.",
      details: { cause: (cause as Error).message },
    });
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();
  let json: unknown = null;
  if (text.length > 0) {
    try {
      json = JSON.parse(text);
    } catch {
      throw new ApiError({
        status: response.status,
        code: "invalid_response",
        message: "Received a non-JSON response from the server.",
      });
    }
  }

  const envelopeParse = bareEnvelopeSchema.safeParse(json);
  if (!envelopeParse.success) {
    throw new ApiError({
      status: response.status,
      code: "invalid_envelope",
      message: "Response did not match the expected envelope shape.",
      details: envelopeParse.error.flatten(),
    });
  }
  const envelope = envelopeParse.data;

  if (!response.ok || envelope.error) {
    throw apiErrorFromEnvelope(
      response.status,
      (envelope.error ?? null) as ApiErrorShape | null,
      `Request failed with status ${response.status}`,
    );
  }

  if (schema && (envelope.data === null || envelope.data === undefined)) {
    throw new ApiError({
      status: 502,
      code: "upstream_empty_data",
      message:
        "The API returned success with an empty `data` field. Re-check Laravel `ApiResponse::success` (JsonResource must be resolved to an array for nested envelopes).",
    });
  }

  if (!schema) {
    return envelope.data as InferResponse<TResp>;
  }

  const typed = makeEnvelopeSchema(schema).safeParse(envelope);
  if (!typed.success) {
    throw new ApiError({
      status: response.status,
      code: "invalid_payload",
      message: "Response payload did not match the expected schema.",
      details: typed.error.flatten(),
    });
  }
  return typed.data.data as InferResponse<TResp>;
}

export const portalApi = {
  show(token: string, requestUuid: string) {
    return portalFetch({
      method: "GET",
      path: `/api/v1/portal/requests/${requestUuid}`,
      token,
      schema: portalRequestSchema,
    });
  },

  issueUploadUrl(
    token: string,
    requestUuid: string,
    documentUuid: string,
    input: PortalIssueUploadInput,
  ) {
    const parsed = portalIssueUploadSchema.parse(input);
    return portalFetch({
      method: "POST",
      path: `/api/v1/portal/requests/${requestUuid}/documents/${documentUuid}/upload-url`,
      token,
      body: parsed,
      schema: portalPresignedResultSchema,
    });
  },

  finaliseUpload(
    token: string,
    requestUuid: string,
    documentUuid: string,
    input: PortalFinaliseUploadInput,
  ) {
    const parsed = portalFinaliseUploadSchema.parse(input);
    return portalFetch({
      method: "POST",
      path: `/api/v1/portal/requests/${requestUuid}/documents/${documentUuid}/files`,
      token,
      body: parsed,
      schema: documentFileSchema,
    });
  },

  downloadUrl(token: string, requestUuid: string, documentUuid: string) {
    return portalFetch({
      method: "GET",
      path: `/api/v1/portal/requests/${requestUuid}/documents/${documentUuid}/download-url`,
      token,
      schema: fileDownloadUrlResultSchema,
    });
  },

  startOtp(
    token: string,
    requestUuid: string,
    input: { channel: "email" | "sms"; value?: string },
  ) {
    const parsed = portalOtpStartInputSchema.parse(input);
    return portalFetch({
      method: "POST",
      path: `/api/v1/portal/requests/${requestUuid}/access/otp`,
      token,
      body: parsed,
      schema: portalOtpSentResultSchema,
      timeoutMs: 60_000,
    });
  },

  verifyOtp(token: string, requestUuid: string, input: { code: string }) {
    const parsed = portalOtpVerifyInputSchema.parse(input);
    return portalFetch({
      method: "POST",
      path: `/api/v1/portal/requests/${requestUuid}/access/otp/verify`,
      token,
      body: parsed,
      schema: portalOtpVerifyResultSchema,
      timeoutMs: 60_000,
    });
  },

  recordConsent(
    token: string,
    requestUuid: string,
    input: { terms_accepted: boolean; privacy_accepted: boolean },
  ) {
    const parsed = portalConsentInputSchema.parse(input);
    return portalFetch({
      method: "POST",
      path: `/api/v1/portal/requests/${requestUuid}/access/consent`,
      token,
      body: parsed,
      schema: portalConsentResultSchema,
      timeoutMs: 60_000,
    });
  },

  markDocumentUnavailable(
    token: string,
    requestUuid: string,
    documentUuid: string,
  ) {
    return portalFetch({
      method: "POST",
      path: `/api/v1/portal/requests/${requestUuid}/documents/${documentUuid}/unavailable`,
      token,
      body: {},
      schema: portalDocumentSchema,
    });
  },

  postApplicantComment(
    token: string,
    requestUuid: string,
    input: PortalStoreCommentInput,
  ) {
    const parsed = portalStoreCommentInputSchema.parse(input);
    return portalFetch({
      method: "POST",
      path: `/api/v1/portal/requests/${requestUuid}/comments`,
      token,
      body: parsed,
      schema: commentSchema,
    });
  },
} as const;
