import type { AuthUser } from "@/lib/api/schemas/auth";

/**
 * Canonical permission string values from Laravel `App\Domain\Enums\AppPermission`.
 * Use for client-side checks against `AuthUser.permissions` (coarse UI gating;
 * the API still enforces policies).
 */
export const AppPermission = {
  OrganizationsView: "organizations.view",
  OrganizationsManage: "organizations.manage",
  UsersView: "users.view",
  UsersManage: "users.manage",
  RequestsView: "requests.view",
  RequestsCreate: "requests.create",
  RequestsUpdate: "requests.update",
  RequestsReview: "requests.review",
  DocumentsView: "documents.view",
  DocumentsUpload: "documents.upload",
  DocumentsReview: "documents.review",
  DocumentsDelete: "documents.delete",
  AuditView: "audit.view",
  RecycleBinView: "recycle_bin.view",
  RecycleBinPurge: "recycle_bin.purge",
  PlatformTenantsRead: "platform.tenants.read",
  PlatformTenantsImpersonate: "platform.tenants.impersonate",
  PlatformAuditView: "platform.audit.view",
  PlatformOperatorsView: "platform.operators.view",
} as const;

export type AppPermissionKey = (typeof AppPermission)[keyof typeof AppPermission];

/** Effective permission set on the current user; defaults to [] if not loaded. */
export function userPermissions(user: AuthUser | null | undefined): readonly string[] {
  if (!user?.permissions?.length) return [];
  return user.permissions;
}

export function userHasPermission(
  user: AuthUser | null | undefined,
  permission: string,
): boolean {
  return userPermissions(user).includes(permission);
}

export function userHasAnyPermission(
  user: AuthUser | null | undefined,
  permissions: readonly string[],
): boolean {
  const set = userPermissions(user);
  return permissions.some((p) => set.includes(p));
}

/**
 * Recycle bin: requires `recycle_bin.view` when `permissions` is present on
 * the session. If the list is missing/empty (older httpOnly cookies, or
 * `permissions` omitted in API), fall back to the same role rule as
 * `navigation.ts` (admin, broker) so the route matches the visible nav item.
 */
export function canViewRecycleBin(
  user: AuthUser | null | undefined,
): boolean {
  if (!user) return false;
  if (userHasPermission(user, AppPermission.RecycleBinView)) return true;
  const p = user.permissions;
  if (p != null && p.length > 0) {
    return false;
  }
  return user.roles?.includes("admin") === true || user.roles?.includes("broker") === true;
}
