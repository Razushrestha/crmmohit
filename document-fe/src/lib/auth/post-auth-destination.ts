import type { AuthUser } from "@/lib/api/schemas/auth";

/**
 * After password or OTP login, route new tenants to mandatory business
 * selection before the main app.
 */
export function getPostAuthDestination(user: AuthUser): string {
  if (user.is_platform) {
    return "/dashboard";
  }
  const org = user.organization;
  if (org && org.business_type == null) {
    return "/onboarding/business-type";
  }
  return "/dashboard";
}

export function requiresBusinessTypeSelection(user: AuthUser): boolean {
  if (user.is_platform) {
    return false;
  }
  return Boolean(user.organization && user.organization.business_type == null);
}
