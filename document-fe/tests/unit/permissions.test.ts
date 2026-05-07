import { describe, expect, it } from "vitest";

import type { AuthUser } from "@/lib/api/schemas/auth";
import {
  AppPermission,
  userHasPermission,
  userPermissions,
} from "@/lib/permissions";

describe("userPermissions", () => {
  it("treats missing permissions as empty", () => {
    const u = { permissions: undefined } as unknown as AuthUser;
    expect(userPermissions(u)).toEqual([]);
  });
});

describe("userHasPermission", () => {
  it("returns true when permission is present", () => {
    const u: AuthUser = {
      id: "00000000-0000-4000-8000-000000000001",
      name: "A",
      email: "a@b.test",
      phone: null,
      user_type: "internal",
      roles: ["broker"],
      permissions: [AppPermission.RequestsView],
      organization: {
        id: "00000000-0000-4000-8000-000000000002",
        name: "Org",
        slug: "org",
        timezone: "UTC",
      },
      email_verified_at: null,
      phone_verified_at: null,
      last_login_at: null,
    };
    expect(userHasPermission(u, AppPermission.RequestsView)).toBe(true);
    expect(userHasPermission(u, AppPermission.OrganizationsManage)).toBe(
      false,
    );
  });
});
