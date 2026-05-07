type UserWithPermissions = {
  permissions?: string[];
  platform_super_admin?: boolean;
} | null | undefined;

/**
 * Canonical permission strings from Laravel `App\Domain\Enums\AppPermission`.
 * Client-side gating only; the API remains authoritative.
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
  AuditView: "audit.view",
  PlatformTenantsRead: "platform.tenants.read",
  PlatformTenantsImpersonate: "platform.tenants.impersonate",
  PlatformAuditView: "platform.audit.view",
  PlatformOperatorsView: "platform.operators.view",
  PlatformTenantsManage: "platform.tenants.manage",
  PlatformOperatorsManage: "platform.operators.manage",
} as const;

export type AppPermissionValue =
  (typeof AppPermission)[keyof typeof AppPermission];

/**
 * Spatie role names for platform staff (`RolesAndPermissionsSeeder`).
 * Tenant org roles live in the same enum on the backend; the admin app
 * only uses platform-prefixed entries in practice.
 */
export const UserRole = {
  SystemOperator: "system_operator",
  PlatformViewer: "platform_viewer",
  PlatformAuditor: "platform_auditor",
} as const;

/** All permissions shown in the platform admin “Access” and capability copy. */
export const PLATFORM_ADMIN_PERMISSIONS: readonly string[] = [
  AppPermission.PlatformTenantsRead,
  AppPermission.PlatformTenantsImpersonate,
  AppPermission.PlatformAuditView,
  AppPermission.PlatformOperatorsView,
  AppPermission.PlatformTenantsManage,
  AppPermission.PlatformOperatorsManage,
];

export function userPermissions(user: UserWithPermissions): readonly string[] {
  if (!user?.permissions?.length) return [];
  return user.permissions;
}

/**
 * Configured platform super admin (see Laravel `User::isPlatformSuperAdmin()`).
 * UI should treat as having every {@link AppPermission} string.
 */
export function isPlatformSuperAdmin(
  user: { platform_super_admin?: boolean } | null | undefined,
): boolean {
  return Boolean(user?.platform_super_admin);
}

export function userHasPermission(
  user: UserWithPermissions,
  permission: string,
): boolean {
  if (isPlatformSuperAdmin(user)) {
    return true;
  }
  return userPermissions(user).includes(permission);
}

export function userHasAnyPermission(
  user: UserWithPermissions,
  permissions: readonly string[],
): boolean {
  if (isPlatformSuperAdmin(user)) {
    return true;
  }
  const set = userPermissions(user);
  return permissions.some((p) => set.includes(p));
}

export function userHasAllPermissions(
  user: UserWithPermissions,
  permissions: readonly string[],
): boolean {
  if (isPlatformSuperAdmin(user)) {
    return true;
  }
  const set = userPermissions(user);
  return permissions.every((p) => set.includes(p));
}

/**
 * `users.is_platform` — account may use platform routes when permitted.
 */
export function isPlatformAccount(user: {
  is_platform?: boolean;
} | null | undefined): boolean {
  return Boolean(user?.is_platform);
}

/**
 * Minimum gate for the platform admin BFF and UI: platform account with
 * read access to tenant directory (`GET /api/v1/platform/organizations`).
 */
export function canAccessPlatformAdminConsole(
  user: {
    is_platform?: boolean;
    permissions?: string[];
    platform_super_admin?: boolean;
  } | null | undefined,
): boolean {
  if (!isPlatformAccount(user)) return false;
  if (isPlatformSuperAdmin(user)) return true;
  return userHasPermission(user, AppPermission.PlatformTenantsRead);
}

/**
 * @deprecated Use {@link canAccessPlatformAdminConsole}
 */
export const isPlatformAdminUser = canAccessPlatformAdminConsole;

/**
 * L2 / support: may set `X-Acting-Organization-Uuid` and use tenant APIs as that org.
 */
export function canImpersonateTenant(user: UserWithPermissions): boolean {
  return userHasPermission(user, AppPermission.PlatformTenantsImpersonate);
}

/**
 * Directory-only: `platform_viewer` style — tenant list and detail, no audit,
 * staff list, or impersonation.
 */
export function isDirectoryOnlyPlatformUser(
  user: UserWithPermissions,
): boolean {
  if (!canAccessPlatformAdminConsole(user)) return false;
  if (isPlatformSuperAdmin(user)) return false;
  if (canImpersonateTenant(user)) return false;
  if (userHasPermission(user, AppPermission.PlatformAuditView)) {
    return false;
  }
  if (userHasPermission(user, AppPermission.PlatformOperatorsView)) {
    return false;
  }
  if (userHasPermission(user, AppPermission.PlatformTenantsManage)) {
    return false;
  }
  if (userHasPermission(user, AppPermission.PlatformOperatorsManage)) {
    return false;
  }
  return true;
}

/**
 * @deprecated Prefer {@link isDirectoryOnlyPlatformUser}; “read only” is ambiguous
 * for roles like `platform_auditor` (no impersonation but has audit/team).
 */
export function isPlatformReadOnly(
  user: UserWithPermissions,
): boolean {
  return isDirectoryOnlyPlatformUser(user);
}

const PLATFORM_CAP_LABEL: Partial<Record<string, string>> = {
  [AppPermission.PlatformTenantsRead]: "View all organizations and tenant metadata",
  [AppPermission.PlatformTenantsImpersonate]:
    "Act as a tenant (support) via broker APIs with org header",
  [AppPermission.PlatformAuditView]: "View the global audit log across all tenants",
  [AppPermission.PlatformOperatorsView]: "View platform operator accounts (staff directory)",
  [AppPermission.PlatformTenantsManage]:
    "Create, update, and remove broker organization records (tenants)",
  [AppPermission.PlatformOperatorsManage]:
    "Create, update, and remove platform staff accounts",
};

export function canManagePlatformTenants(
  user: UserWithPermissions,
): boolean {
  return userHasPermission(user, AppPermission.PlatformTenantsManage);
}

export function canManagePlatformOperators(
  user: UserWithPermissions,
): boolean {
  return userHasPermission(user, AppPermission.PlatformOperatorsManage);
}

/**
 * User-facing labels for each platform permission the user holds.
 * Super admins see all platform capability labels.
 */
export function platformPermissionLabels(
  permissions: readonly string[],
  options?: { superAdmin?: boolean },
): {
  id: string;
  label: string;
}[] {
  const source = options?.superAdmin
    ? PLATFORM_ADMIN_PERMISSIONS
    : PLATFORM_ADMIN_PERMISSIONS.filter((p) => permissions.includes(p));
  return source.map((id) => ({
    id,
    label: PLATFORM_CAP_LABEL[id] ?? id,
  }));
}
