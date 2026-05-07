import { describe, expect, it } from "vitest";

import { ApiError, apiErrorFromEnvelope } from "@/lib/api/errors";
import type { FieldValues, UseFormSetError } from "react-hook-form";

import { applyApiValidation, toUserMessage } from "@/lib/api/form-errors";

describe("ApiError", () => {
  it("exposes validation helpers for 422 responses", () => {
    const err = new ApiError({
      status: 422,
      code: "validation_failed",
      message: "Validation failed",
      details: {
        errors: {
          email: ["The email field is required."],
          password: ["Password is too short."],
        },
      },
    });

    expect(err.isValidation).toBe(true);
    expect(err.fieldErrors.email).toEqual(["The email field is required."]);
  });

  it("flags auth, forbidden, and rate limited statuses", () => {
    expect(new ApiError({ status: 401, code: "x", message: "x" }).isAuth).toBe(
      true,
    );
    expect(
      new ApiError({ status: 403, code: "x", message: "x" }).isForbidden,
    ).toBe(true);
    expect(
      new ApiError({ status: 429, code: "x", message: "x" }).isRateLimited,
    ).toBe(true);
  });
});

describe("apiErrorFromEnvelope", () => {
  it("falls back when envelope has no error", () => {
    const err = apiErrorFromEnvelope(500, null, "Upstream failed");
    expect(err.code).toBe("http_500");
    expect(err.message).toBe("Upstream failed");
  });

  it("uses the envelope code/message when provided", () => {
    const err = apiErrorFromEnvelope(
      400,
      { code: "bad_request", message: "Bad request", details: null },
      "Fallback",
    );
    expect(err.code).toBe("bad_request");
    expect(err.message).toBe("Bad request");
  });
});

describe("applyApiValidation", () => {
  it("sets field errors for validation errors and returns true", () => {
    const calls: Array<{
      field: string;
      msg: string | undefined;
    }> = [];
    const setError: UseFormSetError<FieldValues> = (field, options) => {
      calls.push({
        field: String(field),
        msg: typeof options?.message === "string" ? options.message : undefined,
      });
    };

    const err = new ApiError({
      status: 422,
      code: "validation_failed",
      message: "bad",
      details: {
        errors: { email: ["Email is required"], password: ["Too short"] },
      },
    });

    expect(applyApiValidation(err, setError)).toBe(true);
    expect(calls).toEqual([
      { field: "email", msg: "Email is required" },
      { field: "password", msg: "Too short" },
    ]);
  });

  it("returns false for non-validation errors", () => {
    const setError = (() => {}) as unknown as UseFormSetError<FieldValues>;
    const err = new ApiError({ status: 500, code: "boom", message: "boom" });
    expect(applyApiValidation(err, setError)).toBe(false);
  });
});

describe("toUserMessage", () => {
  it("uses a friendly message for rate limiting", () => {
    const err = new ApiError({
      status: 429,
      code: "rate_limited",
      message: "Slow down",
    });
    expect(toUserMessage(err)).toContain("Too many attempts");
  });

  it("passes through api error messages", () => {
    const err = new ApiError({
      status: 400,
      code: "bad",
      message: "Something specific",
    });
    expect(toUserMessage(err)).toBe("Something specific");
  });

  it("handles non-error values gracefully", () => {
    expect(toUserMessage("wat")).toBe(
      "Something went wrong. Please try again.",
    );
  });
});
