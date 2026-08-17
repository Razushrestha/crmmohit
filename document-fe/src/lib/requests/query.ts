import type { RequestStateValue } from "@/lib/api/schemas/requests";
import type { DashboardRange } from "@/lib/api/schemas/metrics";

type BuildRequestsQueryInput = {
  state?: RequestStateValue | "all";
  q?: string;
  broker?: string;
  per_page?: number;
  page?: number;
  range?: DashboardRange;
};

export function buildRequestsSearchParams(input: BuildRequestsQueryInput): URLSearchParams {
  const params = new URLSearchParams();
  if (input.state && input.state !== "all") params.set("state", input.state);
  if (input.broker) params.set("broker", input.broker);
  if (input.q) params.set("q", input.q);
  if (input.per_page) params.set("per_page", String(input.per_page));
  if (input.page && input.page > 1) params.set("page", String(input.page));
  if (input.range) params.set("range", input.range);
  return params;
}
