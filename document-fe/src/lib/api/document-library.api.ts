import "server-only";

import { z } from "zod";

import { apiFetch } from "./client";
import {
  documentLibraryDeletionPreviewSchema,
  documentLibraryItemInputSchema,
  documentLibraryItemSchema,
  documentLibraryListSchema,
  type DocumentLibraryItemInput,
} from "./schemas/document-library";

export const documentLibraryApi = {
  list(bearerToken: string, query?: { status?: "active" | "archived"; q?: string }) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/document-library",
      bearerToken,
      searchParams: {
        status: query?.status,
        q: query?.q,
      },
      schema: documentLibraryListSchema,
    });
  },

  create(bearerToken: string, input: DocumentLibraryItemInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/document-library",
      bearerToken,
      body: documentLibraryItemInputSchema.parse(input),
      schema: documentLibraryItemSchema,
    });
  },

  update(bearerToken: string, uuid: string, input: DocumentLibraryItemInput) {
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/document-library/${uuid}`,
      bearerToken,
      body: documentLibraryItemInputSchema.parse(input),
      schema: documentLibraryItemSchema,
    });
  },

  deletionPreview(bearerToken: string, uuid: string) {
    const encoded = encodeURIComponent(uuid);
    return apiFetch({
      method: "GET",
      path: `/api/v1/document-library/${encoded}/deletion-preview`,
      bearerToken,
      schema: documentLibraryDeletionPreviewSchema,
    });
  },

  remove(bearerToken: string, uuid: string, options?: { confirmHistorical?: boolean }) {
    const encoded = encodeURIComponent(uuid);
    const qs =
      options?.confirmHistorical === true ? "?confirm_historical=1" : "";
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/document-library/${encoded}${qs}`,
      bearerToken,
      schema: z.object({ deleted: z.boolean() }),
    });
  },
} as const;
