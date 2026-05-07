import type { ApiErrorShape } from "./envelope";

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

  /** Convenience: is this a validation failure carrying per-field errors? */
  get isValidation(): boolean {
    return this.code === "validation_failed" || this.status === 422;
  }

  /** Convenience: extract `{field: [messages]}` shape from validation errors. */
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

  toJSON() {
    return {
      name: this.name,
      status: this.status,
      code: this.code,
      message: this.message,
      details: this.details,
    };
  }
}

export function apiErrorFromEnvelope(
  status: number,
  error: ApiErrorShape | null | undefined,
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
