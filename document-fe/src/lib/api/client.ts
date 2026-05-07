import { z, type ZodTypeAny } from "zod";

import { env } from "@/lib/env";
import {
  bareEnvelopeSchema,
  makeEnvelopeSchema,
  type ApiErrorShape,
} from "./envelope";
import { ApiError, apiErrorFromEnvelope } from "./errors";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type RequestOptions<TResp extends ZodTypeAny | undefined> = {
  method?: HttpMethod;
  path: string;
  body?: unknown;
  headers?: Record<string, string>;
  searchParams?: Record<string, string | number | boolean | null | undefined>;
  schema?: TResp;
  /** When true, we won't parse/require an envelope (e.g. health endpoint). */
  raw?: boolean;
  /** Bearer token forwarded to Laravel. Only set in BFF route handlers. */
  bearerToken?: string | null;
  /** AbortSignal to cancel inflight requests. */
  signal?: AbortSignal;
  /** Override the default timeout for long-running endpoints (e.g. uploads). */
  timeoutMs?: number;
};

/**
 * When Laravel uses `QUEUE_CONNECTION=sync`, mail listeners run in the same
 * request as the HTTP handler and can block on SMTP. Use for POSTs that may
 * trigger mail/SMS (review, transition, resend, etc.).
 */
export const MUTATION_UPSTREAM_TIMEOUT_MS = 60_000;

/** Multipart uploads (BFF → Laravel → object storage). */
export const UPSTREAM_UPLOAD_TIMEOUT_MS = 120_000;

type InferResponse<T extends ZodTypeAny | undefined> = T extends ZodTypeAny
  ? z.infer<T>
  : unknown;

function buildUrl(
  base: string,
  path: string,
  searchParams?: RequestOptions<ZodTypeAny | undefined>["searchParams"],
): string {
  const cleanBase = base.replace(/\/$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${cleanBase}${cleanPath}`);
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/**
 * Thin fetch wrapper used by server-side code only (BFF handlers / RSC).
 * Never import this from a Client Component; client code must hit the Next
 * API routes under `/api/*` so the bearer token stays on the server.
 */
export async function apiFetch<TResp extends ZodTypeAny | undefined>(
  options: RequestOptions<TResp>,
): Promise<InferResponse<TResp>> {
  const {
    method = "GET",
    path,
    body,
    headers = {},
    searchParams,
    schema,
    raw = false,
    bearerToken,
    signal,
    timeoutMs,
  } = options;

  const url = buildUrl(env.BACKEND_URL, path, searchParams);

  const resolvedTimeout = timeoutMs ?? env.BACKEND_TIMEOUT_MS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), resolvedTimeout);
  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  const isFormData =
    typeof FormData !== "undefined" && body !== undefined && body instanceof FormData;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(!isFormData && body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
        ...headers,
      },
      body:
        body === undefined
          ? undefined
          : isFormData
            ? (body as FormData)
            : JSON.stringify(body),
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

  if (raw) {
    if (!response.ok) {
      throw new ApiError({
        status: response.status,
        code: `http_${response.status}`,
        message: `Request failed with status ${response.status}`,
        details: json,
      });
    }
    return json as InferResponse<TResp>;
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
