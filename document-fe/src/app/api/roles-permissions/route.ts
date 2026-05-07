import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { rolePermissionsApi } from "@/lib/api/role-permissions.api";
import { updateRolePermissionMatrixInputSchema } from "@/lib/api/schemas/role-permissions";

export const runtime = "nodejs";

export async function GET() {
  return withAuth(async (token) => {
    const data = await rolePermissionsApi.show(token);
    return ok(data);
  });
}

export async function PATCH(request: NextRequest) {
  return withAuth(async (token) => {
    const body = await parseJson(request, updateRolePermissionMatrixInputSchema);
    if (!body.ok) return body.response;

    const data = await rolePermissionsApi.update(token, body.data);
    return ok(data);
  });
}

