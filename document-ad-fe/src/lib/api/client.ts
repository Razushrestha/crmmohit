import { z, type ZodTypeAny } from "zod";

import { env } from "@/lib/env";

import { bareEnvelopeSchema, makeEnvelopeSchema, type apiErrorShape } from "./envelope";
import { ApiError, apiErrorFromEnvelope } from "./errors";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type RequestOptions<TResp extends ZodTypeAny | undefined> = {
  method?: HttpMethod;
  path: string;
  body?: unknown;
  searchParams?: Record<string, string | number | boolean | null | undefined>;
  schema?: TResp;
  bearerToken?: string | null;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
};

type InferResponse<T extends ZodTypeAny | undefined> = T extends ZodTypeAny
  ? z.infer<T>
  : unknown;

type ApiErrorShape = z.infer<typeof apiErrorShape>;

/** Multipart uploads (BFF → Laravel → object storage). */
export const UPSTREAM_UPLOAD_TIMEOUT_MS = 120_000;

function buildUrl(
  base: string,
  path: string,
  searchParams?: RequestOptions<ZodTypeAny>["searchParams"],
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

export async function apiFetch<TResp extends ZodTypeAny | undefined>(
  options: RequestOptions<TResp>,
): Promise<InferResponse<TResp>> {
  const {
    method = "GET",
    path,
    body,
    searchParams,
    schema,
    bearerToken,
    signal,
    timeoutMs,
    headers = {},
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
        message: "The request took too long to complete.",
      });
    }
    throw new ApiError({
      status: 502,
      code: "upstream_unreachable",
      message: "Unable to reach the API.",
    });
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();
  let json: unknown = null;
  if (text.length > 0) {
    try {
      json = JSON.parse(text) as unknown;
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
      message: "Response did not match the expected shape.",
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
      message: "Empty data from API.",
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
      message: "Response payload did not match.",
      details: typed.error.flatten(),
    });
  }
  return typed.data.data as InferResponse<TResp>;
}
