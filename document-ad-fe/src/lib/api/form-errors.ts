import { ApiError } from "./errors";

/**
 * User-facing summary for a failed request.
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
