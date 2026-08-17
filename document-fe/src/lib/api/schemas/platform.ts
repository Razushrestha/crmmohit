import { z } from "zod";

export const platformDashboardOverviewSchema = z.object({
  kpis: z.object({
    active_tenants: z.number().int().nonnegative(),
    trial_tenants: z.number().int().nonnegative(),
    churned_last_30_days: z.number().int().nonnegative(),
    mrr_cents: z.number().int().nonnegative(),
    arr_cents: z.number().int().nonnegative(),
    revenue_growth_percent: z.number(),
    daily_document_volume: z.number().int().nonnegative(),
    monthly_document_volume: z.number().int().nonnegative(),
    ocr_success_today: z.number().int().nonnegative(),
    ocr_failed_today: z.number().int().nonnegative(),
    ocr_queue_backlog: z.number().int().nonnegative(),
    storage_utilization_bytes: z.number().int().nonnegative(),
    uptime_percent: z.number(),
    support_open_items: z.number().int().nonnegative(),
  }),
  industry_segmentation: z.array(
    z.object({
      segment: z.string(),
      count: z.number().int().nonnegative(),
    }),
  ),
  trends: z.array(
    z.object({
      month: z.string(),
      new_tenants: z.number().int().nonnegative(),
      documents_processed: z.number().int().nonnegative(),
      mrr_snapshot_cents: z.number().int().nonnegative(),
    }),
  ),
});

export type PlatformDashboardOverview = z.infer<
  typeof platformDashboardOverviewSchema
>;

