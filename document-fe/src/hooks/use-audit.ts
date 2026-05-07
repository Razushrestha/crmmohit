"use client";

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import type { TenantAuditItem, TenantAuditList } from "@/lib/api/schemas/audit";

export function useAuditLogs(options: {
  q?: string;
  action?: string;
  page?: number;
  per_page?: number;
  request_uuid?: string;
}) {
  return useQuery<TenantAuditList>({
    queryKey: [
      "audit",
      options.q ?? "",
      options.action ?? "",
      options.request_uuid ?? "",
      options.page ?? 1,
      options.per_page ?? "",
    ],
    queryFn: () => {
      const p = new URLSearchParams();
      if (options.q?.trim()) p.set("q", options.q.trim());
      if (options.action?.trim()) p.set("action", options.action.trim());
      if (options.request_uuid?.trim()) p.set("request_uuid", options.request_uuid.trim());
      if ((options.page ?? 1) > 1) p.set("page", String(options.page));
      if (options.per_page) p.set("per_page", String(options.per_page));
      const qs = p.toString();
      return http<TenantAuditList>(qs ? `/api/audit-logs?${qs}` : "/api/audit-logs");
    },
  });
}

/** Paginates audit logs for a fixed action (e.g. `request.reminder_sent`). */
export function useAuditLogsAllPagesForAction(
  action: string,
  queryOptions?: Omit<UseQueryOptions<TenantAuditItem[]>, "queryKey" | "queryFn">,
) {
  return useQuery<TenantAuditItem[]>({
    queryKey: ["audit", "all-pages", action],
    queryFn: async () => {
      const items: TenantAuditItem[] = [];
      let page = 1;
      let lastPage = 1;
      do {
        const p = new URLSearchParams();
        p.set("action", action);
        p.set("per_page", "100");
        if (page > 1) p.set("page", String(page));
        const data = await http<TenantAuditList>(`/api/audit-logs?${p.toString()}`);
        items.push(...data.items);
        lastPage = data.meta.last_page;
        page += 1;
      } while (page <= lastPage);
      return items;
    },
    staleTime: 60_000,
    ...queryOptions,
  });
}
