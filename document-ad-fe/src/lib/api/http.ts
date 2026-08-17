import { bareEnvelopeSchema } from "./envelope";
import { ApiError, apiErrorFromEnvelope } from "./errors";

type HttpOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
};

async function parseBareEnvelope<T>(response: Response): Promise<T> {
  const text = await response.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text) as unknown;
    } catch {
      throw new ApiError({
        status: response.status,
        code: "invalid_response",
        message: "Unexpected response from the server.",
      });
    }
  }
  const parsed = bareEnvelopeSchema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError({
      status: response.status,
      code: "invalid_envelope",
      message: "Invalid response envelope.",
    });
  }
  const envelope = parsed.data;
  if (!response.ok || envelope.error) {
    throw apiErrorFromEnvelope(
      response.status,
      envelope.error ?? null,
      `Request failed with status ${response.status}`,
    );
  }
  if (envelope.data === null || envelope.data === undefined) {
    throw new ApiError({
      status: 502,
      code: "empty_data",
      message: "Empty data from BFF.",
    });
  }
  return envelope.data as T;
}

export async function http<T = unknown>(
  path: string,
  { method = "GET", body, signal, headers }: HttpOptions = {},
): Promise<T> {
  const response = await fetch(path, {
    method,
    signal,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(headers ?? {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return parseBareEnvelope<T>(response);
}

/** POST multipart/form-data to the BFF (same-origin). */
export async function httpFormMultipartPost<T = unknown>(
  path: string,
  formData: FormData,
  options?: { signal?: AbortSignal },
): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    signal: options?.signal,
    credentials: "same-origin",
    headers: { Accept: "application/json" },
    body: formData,
  });
  return parseBareEnvelope<T>(response);
}
