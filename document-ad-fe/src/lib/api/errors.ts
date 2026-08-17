import type { z } from "zod";

import { apiErrorShape } from "./envelope";

type ApiErrorShapeT = z.infer<typeof apiErrorShape>;

export type ApiErrorInit = {
  status: number;
  code: string;
  message: string;
  details?: unknown;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor({ status, code, message, details }: ApiErrorInit) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details ?? null;
  }

  get isValidation(): boolean {
    return this.code === "validation_failed" || this.status === 422;
  }

  get fieldErrors(): Record<string, string[]> {
    if (!this.isValidation) return {};
    const details = this.details as
      | { errors?: Record<string, string[]> }
      | null
      | undefined;
    return details?.errors ?? {};
  }

  get isAuth(): boolean {
    return this.status === 401 || this.status === 419;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }
}

export function apiErrorFromEnvelope(
  status: number,
  error: ApiErrorShapeT | null | undefined,
  fallbackMessage = "Request failed",
): ApiError {
  if (!error) {
    return new ApiError({
      status,
      code: `http_${status}`,
      message: fallbackMessage,
    });
  }
  return new ApiError({
    status,
    code: error.code,
    message: error.message ?? fallbackMessage,
    details: error.details ?? null,
  });
}
