"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/api/http";

export const authKeys = {
  me: ["auth", "me"] as const,
};

/**
 * BFF sign-out. Clears server session; caller should redirect to `/login`.
 */
export function useLogout() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: () =>
      http<{ logged_out: boolean }>("/api/auth/logout", { method: "POST" }),
    onSuccess: () => {
      qc.removeQueries({ queryKey: authKeys.me });
    },
  });
}
