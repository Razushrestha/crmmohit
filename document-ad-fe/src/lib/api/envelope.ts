import { z, type ZodTypeAny } from "zod";

export const apiErrorShape = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional().nullable(),
});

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
