import { z } from "zod";

export const dashboardRangeSchema = z.enum(["7d", "30d", "90d", "365d"]);
export type DashboardRange = z.infer<typeof dashboardRangeSchema>;

/**
 * {@see \App\Actions\Dashboard\GetRequestMetrics} — dashboard KPI payload.
 */
export const requestMetricsSchema = z.object({
  total_requests: z.number().int().nonnegative(),
  completed_this_month: z.number().int().nonnegative(),
  awaiting_review: z.number().int().nonnegative(),
  at_risk: z.number().int().nonnegative(),
  by_state: z.preprocess(
    (v) => (Array.isArray(v) && v.length === 0 ? {} : v),
    z.record(z.string(), z.number().int().nonnegative()),
  ),
  average_progress: z.number().int().min(0).max(100),
  /** Mean days from created → completed (derived from seconds); null when none finished. */
  avg_days_to_complete: z.number().nullable(),
  /** Mean seconds from creation until the request reaches completed state (includes staff approval). */
  avg_seconds_to_complete: z.number().nullable(),
  /** Mean seconds from invite (`sent_at`, else creation) to first file upload; null when none. */
  avg_seconds_to_first_upload: z.number().nullable(),
  alerts: z.array(
    z.object({
      type: z.string(),
      request_id: z.string().uuid(),
      headline: z.string(),
      subline: z.string().nullable(),
    }),
  ),
  generated_at: z.string(),
  filter: z
    .object({
      range_days: z.number().int().positive(),
      from: z.string(),
      to: z.string(),
    })
    .optional(),
});
export type RequestMetrics = z.infer<typeof requestMetricsSchema>;
