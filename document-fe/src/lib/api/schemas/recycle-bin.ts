import { z } from "zod";

const deletedBySchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().nullable().optional(),
    email: z.string().email().nullable().optional(),
  })
  .nullable()
  .optional();

export const recycleBinItemSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(["document_request", "template"]),
  name: z.string(),
  deleted_at: z.string().nullable().optional(),
  permanent_purge_at: z.string().nullable().optional(),
  deleted_by: deletedBySchema,
});

export const recycleBinListSchema = z.object({
  items: z.array(recycleBinItemSchema),
  meta: z.object({
    retention_days: z.number().int().min(1),
    current_page: z.number().int().positive(),
    per_page: z.number().int().positive(),
    last_page: z.number().int().min(0),
    total: z.number().int().min(0),
  }),
});

export type RecycleBinList = z.infer<typeof recycleBinListSchema>;
export type RecycleBinItem = z.infer<typeof recycleBinItemSchema>;

const purgeOkSchema = z.object({ purged: z.boolean() });
const restoreOkSchema = z.object({ restored: z.boolean(), type: z.string(), id: z.string().uuid() });

export { purgeOkSchema, restoreOkSchema };
