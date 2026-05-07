import * as React from "react";
import { CheckCircle2, Clock, FileText, ShieldAlert } from "lucide-react";

import {
  MetricCard,
  type MetricCardProps,
} from "@/components/features/dashboard/metric-card";

/**
 * Metrics grid showing the four headline KPIs the business cares about.
 * Batch 1 renders placeholder values with explanatory hints — the
 * wiring (layout, roles, responsive breakpoints) is production-ready
 * so Batch 2 just needs to swap in live data from the analytics API.
 */
const metrics: readonly MetricCardProps[] = [
  {
    label: "Active requests",
    value: "—",
    hint: "Wired up in Batch 2",
    icon: FileText,
    placeholder: true,
  },
  {
    label: "Awaiting review",
    value: "—",
    hint: "Broker review queue",
    icon: Clock,
    placeholder: true,
  },
  {
    label: "Completed this week",
    value: "—",
    hint: "Submissions fully approved",
    icon: CheckCircle2,
    placeholder: true,
  },
  {
    label: "At risk",
    value: "—",
    hint: "Escalations past final reminder",
    icon: ShieldAlert,
    placeholder: true,
  },
];

export function MetricsGrid() {
  return (
    <section
      aria-label="Key metrics"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {metrics.map((metric) => (
        <MetricCard key={metric.label} {...metric} />
      ))}
    </section>
  );
}
