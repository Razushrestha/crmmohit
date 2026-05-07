import { z } from "zod";

export const documentLibraryItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  category: z.string().nullable(),
  default_description: z.string().nullable(),
  applies_to_primary: z.boolean(),
  applies_to_secondary: z.boolean(),
  accepted_formats: z.array(z.string()).nullable(),
  max_size_mb: z.number().int().positive(),
  tags: z.array(z.string()).nullable(),
  /** Tenant library: `deleted` is soft-delete (hidden from API lists). */
  status: z.enum(["active", "archived", "deleted"]),
  position: z.number().int().nonnegative(),
  created_at: z.string().nullable(),
  updated_at: z.string().nullable(),
});
export type DocumentLibraryItem = z.infer<typeof documentLibraryItemSchema>;

export const documentLibraryDeletionPreviewSchema = z.object({
  active_request_count: z.number().int().nonnegative(),
  has_historical_submissions: z.boolean(),
  blocked_by_active_requests: z.boolean(),
  can_soft_delete: z.boolean(),
});
export type DocumentLibraryDeletionPreview = z.infer<typeof documentLibraryDeletionPreviewSchema>;

export const documentLibraryListSchema = z.array(documentLibraryItemSchema);

export const documentCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  position: z.number().int().nonnegative(),
  status: z.enum(["active", "archived"]),
  linked_documents_count: z.number().int().nonnegative().optional(),
  created_at: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
});
export type DocumentCategory = z.infer<typeof documentCategorySchema>;
export const documentCategoryListSchema = z.array(documentCategorySchema);

export const documentCategoryInputSchema = z.object({
  name: z.string().min(1).max(120),
  position: z.number().int().min(0).optional(),
  status: z.enum(["active", "archived"]).optional(),
});
export type DocumentCategoryInput = z.infer<typeof documentCategoryInputSchema>;

export const documentLibraryItemInputSchema = z.object({
  name: z.string().min(1).max(180),
  category: z.string().max(120).optional().or(z.literal("")),
  default_description: z.string().max(1000).optional().or(z.literal("")),
  applies_to_primary: z.boolean(),
  applies_to_secondary: z.boolean(),
  accepted_formats: z.array(z.string()).optional(),
  max_size_mb: z.number().int().min(1).max(100),
  tags: z.array(z.string()).optional(),
  status: z.enum(["active", "archived"]).optional(),
  position: z.number().int().min(0).optional(),
});
export type DocumentLibraryItemInput = z.infer<typeof documentLibraryItemInputSchema>;
