import "server-only";

import { z } from "zod";

import { apiFetch } from "./client";
import {
  documentCategoryInputSchema,
  documentCategoryListSchema,
  documentCategorySchema,
  type DocumentCategoryInput,
} from "./schemas/document-library";

export const documentCategoriesApi = {
  list(bearerToken: string, query?: { status?: "active" | "archived"; q?: string }) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/document-categories",
      bearerToken,
      searchParams: {
        status: query?.status,
        q: query?.q,
      },
      schema: documentCategoryListSchema,
    });
  },

  create(bearerToken: string, input: DocumentCategoryInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/document-categories",
      bearerToken,
      body: documentCategoryInputSchema.parse(input),
      schema: documentCategorySchema,
    });
  },

  update(bearerToken: string, uuid: string, input: DocumentCategoryInput) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/document-categories/${uuid}`,
      bearerToken,
      body: documentCategoryInputSchema.parse(input),
      schema: documentCategorySchema,
    });
  },

  remove(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/document-categories/${uuid}`,
      bearerToken,
      schema: z.object({ deleted: z.boolean() }),
    });
  },
} as const;
