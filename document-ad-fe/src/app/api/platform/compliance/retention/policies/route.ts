import { type NextRequest } from "next/server";

import { ok, parseJson } from "@/lib/api/bff";
import { withAuth } from "@/lib/api/bff-auth";
import { platformApi } from "@/lib/api/platform.api";
import { z } from "zod";

export const runtime = "nodejs";

const createPolicySchema = z.object({
  name: z.string().min(1),
  organization_uuid: z.string().uuid().optional().nullable(),
  region: z.string().optional().nullable(),
  business_type_key: z.string().optional().nullable(),
  doc_category: z.string().optional().nullable(),
  action: z.enum(["notify", "archive", "delete"]),
  retention_days: z.number().int().min(1).max(36500),
  legal_hold: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export async function GET() {
  return withAuth(async (token) => {
    const data = await platformApi.listComplianceRetentionPolicies(token);
    return ok(data);
  });
}

export async function POST(request: NextRequest) {
  return withAuth(async (token) => {
    const parsed = await parseJson(request, createPolicySchema);
    if (!parsed.ok) return parsed.response;

    const data = await platformApi.createComplianceRetentionPolicy(token, parsed.data);
    return ok(data);
  });
}
