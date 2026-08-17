import "server-only";

import { apiFetch } from "./client";
import { purgeOkSchema, recycleBinListSchema, restoreOkSchema } from "./schemas/recycle-bin";

export const recycleBinApi = {
  list(
    bearerToken: string,
    options?: { page?: number; per_page?: number; q?: string; type?: "all" | "document_request" | "template" },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/recycle-bin",
      bearerToken,
      searchParams: {
        page: options?.page ?? 1,
        per_page: options?.per_page ?? 20,
        q: options?.q?.trim() || undefined,
        type: options?.type ?? "all",
      },
      schema: recycleBinListSchema,
    });
  },
  restore(bearerToken: string, body: { type: "document_request" | "template"; id: string }) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/recycle-bin/restore",
      bearerToken,
      body,
      schema: restoreOkSchema,
    });
  },
  purge(bearerToken: string, restPath: "document-requests" | "templates", uuid: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/recycle-bin/${restPath}/${uuid}`,
      bearerToken,
      schema: purgeOkSchema,
    });
  },
} as const;
