import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { ApiError } from "./errors";

/**
 * Project backend validation errors onto an RHF form.
 *
 * The backend returns `error.details.errors = { field: [msg, ...] }`.
 * We surface the first message per field via `setError()`.
 *
 * Returns `true` if at least one field-level error was set.
 */
export function applyApiValidation<TForm extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TForm>,
): boolean {
  if (!(error instanceof ApiError) || !error.isValidation) return false;

  let applied = false;
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    const first = messages[0];
    if (!first) continue;
    setError(field as Path<TForm>, { type: "server", message: first });
    applied = true;
  }
  return applied;
}

/**
 * User-facing summary for a failed request. Prefers the backend `message`,
 * falls back to a generic copy.
 */
export function toUserMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.isRateLimited) {
      return "Too many attempts. Please wait a moment and try again.";
    }
    if (error.isAuth) {
      const base =
        error.message || "Your session has expired. Please sign in again.";
      if (
        process.env.NODE_ENV === "development" &&
        error.details &&
        typeof error.details === "object" &&
        !Array.isArray(error.details)
      ) {
        const d = error.details as {
          hint?: string;
          backend_url?: string;
        };
        const parts = [base];
        if (typeof d.hint === "string") {
          parts.push(d.hint);
        }
        if (typeof d.backend_url === "string") {
          parts.push(`BFF upstream (BACKEND_URL): ${d.backend_url}`);
        }
        if (parts.length > 1) {
          return parts.join("\n\n");
        }
      }
      return base;
    }
    return error.message || "Something went wrong. Please try again.";
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
