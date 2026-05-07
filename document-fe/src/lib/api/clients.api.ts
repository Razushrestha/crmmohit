import "server-only";

import { z } from "zod";

import { apiFetch } from "./client";

export const clientsApi = {
  call(bearerToken: string, input: { phone: string; name: string }) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/clients/call",
      bearerToken,
      body: input,
      schema: z.object({ placed: z.boolean() }),
    });
  },
} as const;
