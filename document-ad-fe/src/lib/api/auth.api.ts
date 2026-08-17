import "server-only";

import { apiFetch } from "./client";
import {
  authSessionSchema,
  logoutAckSchema,
  mentionNotificationListSchema,
  type LoginInput,
  userSchema,
} from "./schemas/auth";
import { z } from "zod";

export const authApi = {
  login(input: LoginInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/auth/login",
      body: input,
      schema: authSessionSchema,
    });
  },

  logout(bearerToken: string) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/auth/logout",
      bearerToken,
      schema: logoutAckSchema,
    });
  },

  me(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/me",
      bearerToken,
      schema: userSchema,
    });
  },

  notifications(
    bearerToken: string,
    options?: { unread?: boolean; per_page?: number; page?: number },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/me/notifications",
      bearerToken,
      searchParams: {
        unread: options?.unread ? "1" : undefined,
        per_page: options?.per_page ?? 20,
        page: options?.page ?? 1,
      },
      schema: mentionNotificationListSchema,
    });
  },

  markNotificationRead(bearerToken: string, notificationId: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/me/notifications/${notificationId}/read`,
      bearerToken,
      schema: z.object({
        read: z.literal(true),
        id: z.string(),
      }),
    });
  },
} as const;
