import { withAuth } from "@/lib/api/bff-auth";
import { ok } from "@/lib/api/bff";
import { requestsApi } from "@/lib/api/requests.api";
import { dashboardRangeSchema } from "@/lib/api/schemas/metrics";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuth(async (token) => {
    const url = new URL(request.url);
    const parsedRange = dashboardRangeSchema.safeParse(url.searchParams.get("range"));
    const data = await requestsApi.metrics(token, {
      range: parsedRange.success ? parsedRange.data : undefined,
    });
    return ok(data);
  });
}
