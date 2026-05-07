import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Trend = {
  value: string;
  tone?: "positive" | "negative" | "neutral";
};

export function PlatformKpiCard({
  title,
  value,
  subtitle,
  trend,
  gradient = "surface",
}: {
  title: string;
  value: string;
  subtitle?: string;
  trend?: Trend;
  gradient?: "surface" | "brand" | "blue" | "orange" | "violet" | "green";
}) {
  const tone = trend?.tone ?? "neutral";
  const TrendIcon =
    tone === "positive" ? ArrowUpRight : tone === "negative" ? ArrowDownRight : Minus;
  const gradientClass =
    gradient === "brand"
      ? "bg-brand-gradient text-white border-transparent shadow-[0_16px_34px_rgba(139,92,246,0.3)]"
      : gradient === "blue"
        ? "bg-blue-gradient text-white border-transparent shadow-[0_16px_34px_rgba(59,130,246,0.28)]"
        : gradient === "orange"
          ? "bg-orange-gradient text-white border-transparent shadow-[0_16px_34px_rgba(245,158,11,0.3)]"
          : gradient === "violet"
            ? "bg-violet-gradient text-white border-transparent shadow-[0_16px_34px_rgba(99,102,241,0.3)]"
            : gradient === "green"
              ? "bg-green-gradient text-white border-transparent shadow-[0_16px_34px_rgba(16,185,129,0.3)]"
              : "bg-brand-gradient text-white border-transparent shadow-[0_16px_34px_rgba(139,92,246,0.3)]";
  const mutedTextClass = "text-white/80";

  return (
    <Card className={cn("overflow-hidden", gradientClass)}>
      <div className="pointer-events-none absolute -right-8 -bottom-8 h-24 w-40 rounded-full bg-white/15 blur-xl" />
      <svg
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 w-full opacity-35"
        viewBox="0 0 320 56"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          d="M0 34 C 42 12, 82 56, 128 36 C 172 16, 228 56, 276 30 C 298 19, 310 18, 320 22 L320 56 L0 56 Z"
          fill="rgba(255,255,255,0.26)"
        />
      </svg>
      <CardHeader className="pb-2">
        <CardTitle className={`text-xs font-medium uppercase tracking-wide ${mutedTextClass}`}>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <p className="text-3xl font-semibold tabular-nums">{value}</p>
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-white/20">
            <TrendIcon className="size-4" aria-hidden />
          </span>
        </div>
        {trend ? (
          <p
            className={cn(
              "flex items-center gap-1 text-xs",
              gradient !== "surface" && "text-white/85",
              gradient === "surface" && tone === "positive" && "text-emerald-600",
              gradient === "surface" && tone === "negative" && "text-rose-600",
              gradient === "surface" && tone === "neutral" && "text-muted-foreground",
            )}
          >
            {trend.value}
          </p>
        ) : subtitle ? (
          <p className={`text-xs ${mutedTextClass}`}>{subtitle}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

