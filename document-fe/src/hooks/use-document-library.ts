"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import type {
  DocumentLibraryItem,
  DocumentLibraryItemInput,
} from "@/lib/api/schemas/document-library";

const BASE = "/api/document-library";

export function useDocumentLibrary(options: { status?: "active" | "archived"; q?: string } = {}) {
  return useQuery<DocumentLibraryItem[]>({
    queryKey: ["document-library", options],
    queryFn: () => {
      const params = new URLSearchParams();
      if (options.status) params.set("status", options.status);
      if (options.q) params.set("q", options.q);
      return http<DocumentLibraryItem[]>(`${BASE}?${params.toString()}`);
    },
  });
}

export function useCreateDocumentLibraryItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: DocumentLibraryItemInput) =>
      http<DocumentLibraryItem>(BASE, { method: "POST", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["document-library"] }),
  });
}

export function useUpdateDocumentLibraryItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: DocumentLibraryItemInput }) =>
      http<DocumentLibraryItem>(`${BASE}/${id}`, { method: "PATCH", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["document-library"] }),
  });
}

export function useDeleteDocumentLibraryItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      confirmHistorical,
    }: {
      id: string;
      confirmHistorical?: boolean;
    }) =>
      http<{ deleted: boolean }>(
        `${BASE}/${encodeURIComponent(id)}${confirmHistorical ? "?confirm_historical=1" : ""}`,
        { method: "DELETE" },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["document-library"] }),
  });
}
