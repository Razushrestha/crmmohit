import "server-only";

import { apiFetch } from "./client";
import {
  rolePermissionMatrixSchema,
  updateRolePermissionMatrixInputSchema,
  type UpdateRolePermissionMatrixInput,
} from "./schemas/role-permissions";

export const rolePermissionsApi = {
  show(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/roles-permissions",
      bearerToken,
      schema: rolePermissionMatrixSchema,
    });
  },

  update(bearerToken: string, body: UpdateRolePermissionMatrixInput) {
    const payload = updateRolePermissionMatrixInputSchema.parse(body);
    return apiFetch({
      method: "PATCH",
      path: "/api/v1/roles-permissions",
      bearerToken,
      body: payload,
      schema: rolePermissionMatrixSchema,
    });
  },
} as const;

