"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import type {
  TeamCreateInput,
  TeamList,
  TeamMember,
  TeamUpdateInput,
} from "@/lib/api/schemas/team";

export const teamKeys = {
  all: ["team"] as const,
  list: (q: string, page: number) => ["team", "list", q, page] as const,
};

export function useTeam(options: { q?: string; page?: number; per_page?: number }) {
  return useQuery<TeamList>({
    queryKey: teamKeys.list(options.q ?? "", options.page ?? 1),
    queryFn: () => {
      const p = new URLSearchParams();
      if (options.q?.trim()) p.set("q", options.q.trim());
      if ((options.page ?? 1) > 1) p.set("page", String(options.page));
      if (options.per_page) p.set("per_page", String(options.per_page));
      const qs = p.toString();
      return http<TeamList>(qs ? `/api/team?${qs}` : "/api/team");
    },
  });
}

export function useCreateTeamMember() {
  const qc = useQueryClient();
  return useMutation<TeamMember, Error, TeamCreateInput>({
    mutationFn: (input) => http<TeamMember>("/api/team", { method: "POST", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: teamKeys.all }),
  });
}

export function useUpdateTeamMember(id: string) {
  const qc = useQueryClient();
  return useMutation<TeamMember, Error, TeamUpdateInput>({
    mutationFn: (input) =>
      http<TeamMember>(`/api/team/${id}`, { method: "PATCH", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: teamKeys.all }),
  });
}

export function useDeleteTeamMember() {
  const qc = useQueryClient();
  return useMutation<{ deleted: true }, Error, string>({
    mutationFn: (id) =>
      http<{ deleted: true }>(`/api/team/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: teamKeys.all }),
  });
}
