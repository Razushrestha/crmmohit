import { z } from "zod";

export const editableRoleSchema = z.enum(["admin", "broker", "operations"]);
export type EditableRole = z.infer<typeof editableRoleSchema>;

const permissionKeySchema = z.enum([
  "organizations.view",
  "organizations.manage",
  "users.view",
  "users.manage",
  "requests.view",
  "requests.create",
  "requests.update",
  "requests.review",
  "documents.view",
  "documents.upload",
  "documents.review",
  "documents.delete",
  "audit.view",
  "recycle_bin.view",
  "recycle_bin.purge",
]);
export type PermissionKey = z.infer<typeof permissionKeySchema>;

export const rolePermissionMatrixSchema = z.object({
  editable_roles: z.array(editableRoleSchema),
  permissions: z.array(permissionKeySchema),
  roles: z.object({
    admin: z.array(permissionKeySchema),
    broker: z.array(permissionKeySchema),
    operations: z.array(permissionKeySchema),
  }),
});
export type RolePermissionMatrix = z.infer<typeof rolePermissionMatrixSchema>;

export const updateRolePermissionMatrixInputSchema = z.object({
  roles: z.object({
    admin: z.array(permissionKeySchema),
    broker: z.array(permissionKeySchema),
    operations: z.array(permissionKeySchema),
  }),
});
export type UpdateRolePermissionMatrixInput = z.infer<typeof updateRolePermissionMatrixInputSchema>;

