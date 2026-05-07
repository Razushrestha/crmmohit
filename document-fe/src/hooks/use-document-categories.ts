"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import type {
  DocumentCategory,
  DocumentCategoryInput,
} from "@/lib/api/schemas/document-library";

const BASE = "/api/document-categories";

export function useDocumentCategories(options: { status?: "active" | "archived"; q?: string } = {}) {
  return useQuery<DocumentCategory[]>({
    queryKey: ["document-categories", options],
    queryFn: () => {
      const params = new URLSearchParams();
      if (options.status) params.set("status", options.status);
      if (options.q) params.set("q", options.q);
      return http<DocumentCategory[]>(`${BASE}?${params.toString()}`);
    },
  });
}

export function useCreateDocumentCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: DocumentCategoryInput) =>
      http<DocumentCategory>(BASE, { method: "POST", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["document-categories"] }),
  });
}

export function useDeleteDocumentCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => http<{ deleted: boolean }>(`${BASE}/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["document-categories"] }),
  });
}
