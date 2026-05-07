import "server-only";

import { apiFetch } from "./client";
import { tenantAuditListSchema } from "./schemas/audit";

export const auditApi = {
  list(
    bearerToken: string,
    options?: {
      q?: string;
      action?: string;
      page?: number;
      per_page?: number;
      request_uuid?: string;
    },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/audit-logs",
      bearerToken,
      searchParams: {
        q: options?.q?.trim() || undefined,
        action: options?.action?.trim() || undefined,
        request_uuid: options?.request_uuid?.trim() || undefined,
        page: options?.page ?? 1,
        per_page: options?.per_page ?? 50,
      },
      schema: tenantAuditListSchema,
    });
  },
} as const;
