"use client";

import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import {
  portalRequestSchema,
  type PortalRequest,
} from "@/lib/api/schemas/portal";

import { portalHeaders } from "./use-portal-token";

export const portalKeys = {
  all: ["portal"] as const,
  detail: (uuid: string) => ["portal", "requests", uuid] as const,
};

/**
 * Fetches the applicant-facing view of a document request.
 *
 * The query is disabled until a portal token is available so we never
 * call the BFF anonymously; the component is expected to show the
 * expired-link UI when `tokenState.status === 'missing'`.
 */
export function usePortalRequest(uuid: string, token: string | null) {
  return useQuery<PortalRequest>({
    queryKey: portalKeys.detail(uuid),
    enabled: Boolean(uuid) && Boolean(token),
    staleTime: 15 * 1000,
    queryFn: async () => {
      const raw = await http<unknown>(`/api/portal/requests/${uuid}`, {
        headers: token ? portalHeaders(token) : undefined,
      });
      return portalRequestSchema.parse(raw);
    },
  });
}
