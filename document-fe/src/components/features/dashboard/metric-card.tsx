import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type MetricTrend = "up" | "down" | "flat";

export type MetricCardProps = {
  label: string;
  value: string;
  hint?: string;
  trendLabel?: string;
  trend?: MetricTrend;
  tone?: "brand" | "blue" | "orange" | "green" | "violet";
  icon: LucideIcon;
  /**
   * When true the card is rendered in an "awaiting-data" style with a
   * dashed border, conveying that the metric is wired but will light up
   * once Batch 2 starts pushing data.
   */
  placeholder?: boolean;
};

const trendClasses: Record<MetricTrend, string> = {
  up: "border-emerald-200/70 bg-emerald-400/20 text-white",
  down: "border-rose-200/70 bg-rose-400/20 text-white",
  flat: "border-white/50 bg-white/15 text-white",
};

export function MetricCard({
  label,
  value,
  hint,
  trend = "flat",
  trendLabel,
  tone = "brand",
  icon: Icon,
  placeholder,
}: MetricCardProps) {
  const toneClass =
    tone === "brand"
      ? "bg-brand-gradient text-white shadow-[0_14px_30px_rgba(139,92,246,0.34)]"
      : tone === "blue"
        ? "bg-blue-gradient text-white shadow-[0_14px_30px_rgba(59,130,246,0.34)]"
        : tone === "orange"
          ? "bg-orange-gradient text-white shadow-[0_14px_30px_rgba(245,158,11,0.34)]"
          : tone === "green"
            ? "bg-green-gradient text-white shadow-[0_14px_30px_rgba(16,185,129,0.34)]"
            : "bg-violet-gradient text-white shadow-[0_14px_30px_rgba(99,102,241,0.34)]";

  return (
    <Card
      className={cn(
        "relative overflow-hidden border-transparent transition-all",
        toneClass,
        placeholder && "border border-white/40 border-dashed opacity-85",
      )}
    >
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-white/14 blur-md" />
      <div className="pointer-events-none absolute -left-6 bottom-2 h-16 w-20 rounded-full bg-white/10 blur-md" />
      <svg
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 w-full opacity-35"
        viewBox="0 0 320 56"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          d="M0 30 C 44 8, 96 58, 148 34 C 198 12, 246 52, 320 24 L320 56 L0 56 Z"
          fill="rgba(255,255,255,0.3)"
        />
      </svg>
      <CardHeader className="relative z-10 gap-3">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <CardDescription className="text-xs font-medium tracking-wide text-white/80 uppercase">
              {label}
            </CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums">
              {value}
            </CardTitle>
          </div>
          <span
            aria-hidden
            className="flex size-9 items-center justify-center rounded-xl bg-white/20 text-white"
          >
            <Icon className="size-4" />
          </span>
        </div>

        {trendLabel || hint ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {trendLabel ? (
              <Badge
                variant="outline"
                className={cn(
                  "rounded-sm border-white/50 bg-white/15 font-medium text-white",
                  trendClasses[trend],
                )}
              >
                {trendLabel}
              </Badge>
            ) : null}
            {hint ? (
              <span className="text-white/85">{hint}</span>
            ) : null}
          </div>
        ) : null}
      </CardHeader>
    </Card>
  );
}
