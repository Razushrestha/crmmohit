import "server-only";

import { NextResponse } from "next/server";
import { z, type ZodTypeAny } from "zod";

import { ApiError } from "./errors";

/**
 * Success envelope matching the backend shape so that client-side code can
 * parse all responses with a single Zod schema regardless of origin.
 */
export function ok<T>(data: T, init?: { status?: number; meta?: unknown }) {
  return NextResponse.json(
    { data, meta: init?.meta ?? null, error: null },
    { status: init?.status ?? 200 },
  );
}

export function fail(error: ApiError) {
  return NextResponse.json(
    {
      data: null,
      meta: null,
      error: {
        code: error.code,
        message: error.message,
        details: error.details ?? null,
      },
    },
    { status: error.status },
  );
}

export function unexpected(cause: unknown) {
  const message =
    cause instanceof Error ? cause.message : "An unexpected error occurred.";

  return NextResponse.json(
    {
      data: null,
      meta: null,
      error: {
        code: "internal_error",
        message,
        details: null,
      },
    },
    { status: 500 },
  );
}

/**
 * Parse a JSON request body against a Zod schema and return either the parsed
 * value or a JSON error response. Designed for early-return in route handlers.
 */
export async function parseJson<T extends ZodTypeAny>(
  request: Request,
  schema: T,
): Promise<
  { ok: true; data: z.infer<T> } | { ok: false; response: NextResponse }
> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      ok: false,
      response: fail(
        new ApiError({
          status: 400,
          code: "invalid_json",
          message: "Request body must be valid JSON.",
        }),
      ),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: fail(
        new ApiError({
          status: 422,
          code: "validation_failed",
          message: "Request validation failed.",
          details: {
            errors: parsed.error.flatten().fieldErrors,
          },
        }),
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
