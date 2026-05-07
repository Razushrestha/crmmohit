"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import type {
  RolePermissionMatrix,
  UpdateRolePermissionMatrixInput,
} from "@/lib/api/schemas/role-permissions";

const KEY = ["settings", "roles-permissions"] as const;

export function useRolePermissionMatrix() {
  return useQuery<RolePermissionMatrix>({
    queryKey: KEY,
    queryFn: () => http<RolePermissionMatrix>("/api/roles-permissions"),
    staleTime: 30_000,
  });
}

export function useUpdateRolePermissionMatrix() {
  const qc = useQueryClient();
  return useMutation<RolePermissionMatrix, Error, UpdateRolePermissionMatrixInput>({
    mutationFn: (input) =>
      http<RolePermissionMatrix>("/api/roles-permissions", {
        method: "PATCH",
        body: input,
      }),
    onSuccess: (data) => {
      qc.setQueryData(KEY, data);
    },
  });
}

