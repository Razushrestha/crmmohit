import * as React from "react";

import { cn } from "@/lib/utils";

type Props = {
  value: number;
  size?: number;
  className?: string;
  /** Renders inside the ring (e.g. <span>50%</span>). */
  centerLabel?: React.ReactNode;
  "aria-label"?: string;
};

/**
 * Compact circular progress (SVG) for list rows. Uses theme foreground stroke.
 */
export function CircularProgress({
  value,
  size = 40,
  className,
  centerLabel,
  "aria-label": ariaLabel,
}: Props) {
  const v = Math.min(100, Math.max(0, value));
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (v / 100) * c;

  const svg = (
    <svg
      width={size}
      height={size}
      className={cn("shrink-0 -rotate-90", !centerLabel && className)}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={ariaLabel ?? `${v}% complete`}
    >
      <title>{ariaLabel ?? `${v}%`}</title>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        className="stroke-muted"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        className="stroke-primary"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
      />
    </svg>
  );

  if (centerLabel == null) {
    return svg;
  }

  const fontSize = Math.max(10, Math.round(size * 0.24));

  return (
    <div
      className={cn("relative inline-flex shrink-0", className)}
      style={{ width: size, height: size }}
    >
      {svg}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        aria-hidden
      >
        <span
          className="text-foreground font-semibold tabular-nums leading-none"
          style={{ fontSize }}
        >
          {centerLabel}
        </span>
      </div>
    </div>
  );
}
