type RevenuePoint = {
  period_start: string;
  mrr_cents: number;
  arr_cents: number;
};

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString(undefined, {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 0,
  });
}

function shortLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * Responsive time-series for dashboard-filter window (backend bucketed).
 */
export function RevenuePeriodSeriesChart({
  series,
  metric,
}: {
  series: RevenuePoint[];
  metric: "mrr" | "arr";
}) {
  if (series.length === 0) {
    return <p className="text-muted-foreground text-sm">No data available</p>;
  }

  const vbW = 640;
  const vbH = 260;
  const padding = { top: 18, right: 16, bottom: 44, left: 54 };
  const chartW = vbW - padding.left - padding.right;
  const chartH = vbH - padding.top - padding.bottom;

  const values = series.map((p) => (metric === "arr" ? p.arr_cents : p.mrr_cents));
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const span = Math.max(1, max - min);

  const points = series.map((row, i) => {
    const value = metric === "arr" ? row.arr_cents : row.mrr_cents;
    const x = padding.left + (i / Math.max(1, series.length - 1)) * chartW;
    const y = padding.top + ((max - value) / span) * chartH;
    return { x, y, label: shortLabel(row.period_start), value };
  });

  const linePath = points.reduce((acc, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1]!;
    const controlX = (previous.x + point.x) / 2;
    return `${acc} C ${controlX} ${previous.y}, ${controlX} ${point.y}, ${point.x} ${point.y}`;
  }, "");

  const areaPath = `${linePath} L ${points[points.length - 1]?.x} ${padding.top + chartH} L ${points[0]?.x} ${padding.top + chartH} Z`;

  const ticks = 4;
  const yTicks = Array.from({ length: ticks + 1 }, (_, idx) => {
    const v = min + ((ticks - idx) / ticks) * span;
    const y = padding.top + (idx / ticks) * chartH;
    return { v, y };
  });

  const lineStart = metric === "arr" ? "#06B6D4" : "#EC4899";
  const lineEnd = metric === "arr" ? "#3B82F6" : "#8B5CF6";
  const seriesLabel = metric === "arr" ? "ARR (annualized snapshot)" : "MRR snapshot";

  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-xs">{seriesLabel}</p>
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="aspect-[640/260] h-auto w-full max-w-full"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`${seriesLabel} for selected period`}
      >
        <defs>
          <linearGradient id={`period-fill-${metric}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lineStart} stopOpacity="0.28" />
            <stop offset="100%" stopColor={lineEnd} stopOpacity="0.04" />
          </linearGradient>
          <linearGradient id={`period-line-${metric}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={lineStart} />
            <stop offset="100%" stopColor={lineEnd} />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => (
          <g key={tick.y}>
            <line
              x1={padding.left}
              y1={tick.y}
              x2={padding.left + chartW}
              y2={tick.y}
              stroke="var(--border)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <text
              x={padding.left - 8}
              y={tick.y + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[9px]"
            >
              {formatMoney(Math.round(tick.v))}
            </text>
          </g>
        ))}

        <path d={areaPath} fill={`url(#period-fill-${metric})`} />
        <path
          d={linePath}
          fill="none"
          stroke={`url(#period-line-${metric})`}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((p) => (
          <circle key={`${p.label}-${p.x}`} cx={p.x} cy={p.y} r="3.5" fill={lineEnd} />
        ))}

        {points.map((p) => (
          <text
            key={`x-${p.label}-${p.x}`}
            x={p.x}
            y={padding.top + chartH + 28}
            textAnchor="middle"
            className="fill-muted-foreground text-[9px]"
          >
            {p.label}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function DocumentVolumePeriodChart({
  series,
}: {
  series: { period_start: string; upload_count: number }[];
}) {
  if (series.length === 0) {
    return <p className="text-muted-foreground text-sm">No data available</p>;
  }

  const vbW = 640;
  const vbH = 240;
  const padding = { top: 18, right: 16, bottom: 44, left: 44 };
  const chartW = vbW - padding.left - padding.right;
  const chartH = vbH - padding.top - padding.bottom;

  const maxV = Math.max(1, ...series.map((s) => s.upload_count));
  const slot = chartW / Math.max(series.length, 1);

  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-xs">Document uploads (bucketed)</p>
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="aspect-[640/240] h-auto w-full max-w-full"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Document upload volume"
      >
        <rect x={padding.left} y={padding.top} width={chartW} height={chartH} fill="transparent" />

        {series.map((row, i) => {
          const barW = Math.max(6, slot * 0.62);
          const x = padding.left + i * slot + (slot - barW) / 2;
          const h = (row.upload_count / maxV) * chartH;
          const y = padding.top + chartH - h;
          const cx = x + barW / 2;

          return (
            <g key={`bar-${row.period_start}-${i}`}>
              <rect x={x} y={y} width={barW} height={Math.max(h, 2)} rx={4} fill="#6366F1" opacity={0.85} />
              <text
                x={cx}
                y={padding.top + chartH + 26}
                textAnchor="middle"
                className="fill-muted-foreground text-[9px]"
              >
                {shortLabel(row.period_start)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
