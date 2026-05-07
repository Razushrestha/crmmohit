"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import type { RecycleBinList } from "@/lib/api/schemas/recycle-bin";

function pathForPurge(type: "document_request" | "template", id: string): string {
  const t = type === "document_request" ? "document-requests" : "templates";
  return `/api/recycle-bin/${t}/${id}`;
}

export function useRecycleBinList(options: {
  q?: string;
  type?: "all" | "document_request" | "template";
  page?: number;
  per_page?: number;
}) {
  return useQuery<RecycleBinList>({
    queryKey: [
      "recycle-bin",
      options.q ?? "",
      options.type ?? "all",
      options.page ?? 1,
      options.per_page ?? 20,
    ],
    queryFn: () => {
      const p = new URLSearchParams();
      if (options.q?.trim()) p.set("q", options.q.trim());
      if (options.type && options.type !== "all") p.set("type", options.type);
      if ((options.page ?? 1) > 1) p.set("page", String(options.page));
      if (options.per_page) p.set("per_page", String(options.per_page));
      const qs = p.toString();
      return http<RecycleBinList>(qs ? `/api/recycle-bin?${qs}` : "/api/recycle-bin");
    },
  });
}

export function useRestoreRecycleItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { type: "document_request" | "template"; id: string }) =>
      http<{ restored: boolean; type: string; id: string }>("/api/recycle-bin/restore", {
        method: "POST",
        body,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["recycle-bin"] });
      void qc.invalidateQueries({ queryKey: ["requests"] });
      void qc.invalidateQueries({ queryKey: ["templates"] });
      void qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function usePurgeRecycleItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (arg: { type: "document_request" | "template"; id: string }) =>
      http<{ purged: boolean }>(pathForPurge(arg.type, arg.id), { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["recycle-bin"] });
      void qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}
