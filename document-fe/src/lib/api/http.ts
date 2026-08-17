import { bareEnvelopeSchema } from "./envelope";
import { ApiError, apiErrorFromEnvelope } from "./errors";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type HttpOptions = {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
};

async function parseBareEnvelope<T>(response: Response): Promise<T> {
  const text = await response.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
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
      message: "Response did not match the expected shape.",
    });
  }

  if (!response.ok || parsed.data.error) {
    const apiError = apiErrorFromEnvelope(response.status, parsed.data.error);
    if (apiError.isAuth && typeof window !== "undefined") {
      const current = window.location.pathname + window.location.search;
      const target = `/login?reason=session_expired&next=${encodeURIComponent(current)}`;
      if (window.location.pathname !== "/login") {
        window.location.assign(target);
      }
    }
    throw apiError;
  }

  return parsed.data.data as T;
}

/**
 * Client-side fetch helper for calling the Next.js BFF (never call Laravel
 * directly from the browser). All responses are parsed through the envelope
 * contract and errors are thrown as `ApiError`.
 */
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

/** POST multipart/form-data to the BFF (same-origin); skips JSON Content-Type. */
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
