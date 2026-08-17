"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import {
  type Template,
  type TemplateInput,
} from "@/lib/api/schemas/templates";

const BASE = "/api/templates";

export const templateKeys = {
  all: ["templates"] as const,
  list: (includeArchived: boolean) =>
    ["templates", "list", { includeArchived }] as const,
  detail: (uuid: string) => ["templates", "detail", uuid] as const,
};

export function useTemplates(
  options: { includeArchived?: boolean; q?: string } = {},
  queryOptions?: Omit<UseQueryOptions<Template[]>, "queryKey" | "queryFn">,
) {
  const includeArchived = options.includeArchived ?? false;
  return useQuery<Template[]>({
    queryKey: templateKeys.list(includeArchived),
    queryFn: () => {
      const params = new URLSearchParams();
      if (includeArchived) params.set("include_archived", "true");
      if (options.q) params.set("q", options.q);
      return http<Template[]>(`${BASE}?${params.toString()}`);
    },
    ...queryOptions,
  });
}

export function useTemplate(uuid: string | undefined) {
  return useQuery<Template>({
    queryKey: uuid ? templateKeys.detail(uuid) : ["templates", "detail", "__nil"],
    queryFn: () => http<Template>(`${BASE}/${uuid}`),
    enabled: Boolean(uuid),
  });
}

export function useCreateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TemplateInput) =>
      http<Template>(BASE, { method: "POST", body: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

export function useUpdateTemplate(uuid: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TemplateInput) =>
      http<Template>(`${BASE}/${uuid}`, { method: "PATCH", body: input }),
    onSuccess: (template) => {
      qc.setQueryData(templateKeys.detail(uuid), template);
      void qc.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

export function useArchiveTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) =>
      http<Template>(`${BASE}/${uuid}/archive`, { method: "POST" }),
    onSuccess: (_template, uuid) => {
      void qc.invalidateQueries({ queryKey: templateKeys.all });
      void qc.invalidateQueries({ queryKey: templateKeys.detail(uuid) });
    },
  });
}

export function useDuplicateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) =>
      http<Template>(`${BASE}/${uuid}/duplicate`, { method: "POST" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

export function useDeleteTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) =>
      http<{ deleted: boolean }>(`${BASE}/${uuid}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}
