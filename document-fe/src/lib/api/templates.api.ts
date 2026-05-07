import "server-only";

import { z } from "zod";

import { apiFetch } from "./client";
import {
  templateListSchema,
  templateSchema,
  type TemplateInput,
} from "./schemas/templates";

export const templateListQuerySchema = z.object({
  include_archived: z.boolean().optional(),
  q: z.string().optional(),
});
export type TemplateListQuery = z.infer<typeof templateListQuerySchema>;

export const templatesApi = {
  list(bearerToken: string, query: TemplateListQuery = {}) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/templates",
      bearerToken,
      searchParams: {
        include_archived: query.include_archived ? "true" : "false",
        q: query.q ?? undefined,
        per_page: 100,
      },
      schema: templateListSchema,
    });
  },

  show(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "GET",
      path: `/api/v1/templates/${uuid}`,
      bearerToken,
      schema: templateSchema,
    });
  },

  create(bearerToken: string, input: TemplateInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/templates",
      bearerToken,
      body: input,
      schema: templateSchema,
    });
  },

  update(bearerToken: string, uuid: string, input: TemplateInput) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/templates/${uuid}`,
      bearerToken,
      body: input,
      schema: templateSchema,
    });
  },

  archive(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/templates/${uuid}/archive`,
      bearerToken,
      schema: templateSchema,
    });
  },

  duplicate(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/templates/${uuid}/duplicate`,
      bearerToken,
      schema: templateSchema,
    });
  },

  remove(bearerToken: string, uuid: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/templates/${uuid}`,
      bearerToken,
      schema: z.object({ deleted: z.boolean() }),
    });
  },
} as const;
