import "server-only";

import { apiFetch } from "@/lib/api/client";
import { platformDashboardOverviewSchema } from "@/lib/api/schemas/platform";

export const platformApi = {
  dashboardOverview(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/platform/dashboard/overview",
      bearerToken,
      schema: platformDashboardOverviewSchema,
    });
  },
};

