import "server-only";

import { apiFetch } from "./client";
import {
  teamCreateSchema,
  teamDeleteSchema,
  teamListSchema,
  teamMemberSchema,
  teamUpdateSchema,
  type TeamCreateInput,
  type TeamUpdateInput,
} from "./schemas/team";

export const teamApi = {
  list(
    bearerToken: string,
    options?: { q?: string; page?: number; per_page?: number },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/users",
      bearerToken,
      searchParams: {
        q: options?.q?.trim() || undefined,
        page: options?.page ?? 1,
        per_page: options?.per_page ?? 25,
      },
      schema: teamListSchema,
    });
  },

  create(bearerToken: string, body: TeamCreateInput) {
    const payload = teamCreateSchema.parse(body);
    return apiFetch({
      method: "POST",
      path: "/api/v1/users",
      bearerToken,
      body: payload,
      schema: teamMemberSchema,
    });
  },

  update(bearerToken: string, memberId: string, body: TeamUpdateInput) {
    const payload = teamUpdateSchema.parse(body);
    return apiFetch({
      method: "PATCH",
      path: `/api/v1/users/${memberId}`,
      bearerToken,
      body: payload,
      schema: teamMemberSchema,
    });
  },

  delete(bearerToken: string, memberId: string) {
    return apiFetch({
      method: "DELETE",
      path: `/api/v1/users/${memberId}`,
      bearerToken,
      schema: teamDeleteSchema,
    });
  },
} as const;
