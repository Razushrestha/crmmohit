import { z, type ZodTypeAny } from "zod";

/**
 * Backend responses follow the shape:
 *   { "data": ... | null, "meta": ... | null, "error": { code, message, details } | null }
 *
 * Exactly one of `data` / `error` is populated per response.
 * `meta` is optional extra context (pagination, rate-limit info, etc.).
 */
export const apiErrorShape = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional().nullable(),
});

export type ApiErrorShape = z.infer<typeof apiErrorShape>;

export function makeEnvelopeSchema<T extends ZodTypeAny>(dataSchema: T) {
  return z.object({
    data: dataSchema.nullish(),
    meta: z.unknown().nullish(),
    error: apiErrorShape.nullish(),
  });
}

export const bareEnvelopeSchema = z.object({
  data: z.unknown().nullish(),
  meta: z.unknown().nullish(),
  error: apiErrorShape.nullish(),
});
