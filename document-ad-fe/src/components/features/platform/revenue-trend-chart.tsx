type TrendPoint = {
  month: string;
  mrr_snapshot_cents: number;
};

type RevenueTrendMetric = "mrr" | "arr";

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString(undefined, {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 0,
  });
}

export function RevenueTrendChart({
  trends,
  metric = "mrr",
}: {
  trends: TrendPoint[];
  metric?: RevenueTrendMetric;
}) {
  if (trends.length === 0) {
    return <p className="text-muted-foreground text-sm">No trend data available.</p>;
  }

  const width = 760;
  const height = 250;
  const padding = { top: 20, right: 24, bottom: 42, left: 56 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const values = trends.map((t) =>
    metric === "arr" ? t.mrr_snapshot_cents * 12 : t.mrr_snapshot_cents,
  );
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const range = Math.max(1, max - min);

  const points = trends.map((row, i) => {
    const value = metric === "arr" ? row.mrr_snapshot_cents * 12 : row.mrr_snapshot_cents;
    const x = padding.left + (i / Math.max(1, trends.length - 1)) * chartW;
    const y = padding.top + ((max - value) / range) * chartH;
    return { x, y, label: row.month, value };
  });

  const linePath = points.reduce((acc, point, index) => {
    if (index === 0) {
      return `M ${point.x} ${point.y}`;
    }
    const previous = points[index - 1]!;
    const controlX = (previous.x + point.x) / 2;
    return `${acc} C ${controlX} ${previous.y}, ${controlX} ${point.y}, ${point.x} ${point.y}`;
  }, "");
  const areaPath = `${linePath} L ${points[points.length - 1]?.x} ${padding.top + chartH} L ${points[0]?.x} ${padding.top + chartH} Z`;
  const ticks = 4;
  const yTicks = Array.from({ length: ticks + 1 }, (_, idx) => {
    const v = min + ((ticks - idx) / ticks) * range;
    const y = padding.top + (idx / ticks) * chartH;
    return { v, y };
  });
  const lineGradientId = metric === "arr" ? "rev-line-arr" : "rev-line-mrr";
  const fillGradientId = metric === "arr" ? "rev-fill-arr" : "rev-fill-mrr";
  const dotGradientId = metric === "arr" ? "rev-dot-arr" : "rev-dot-mrr";
  const glowFilterId = metric === "arr" ? "rev-glow-arr" : "rev-glow-mrr";
  const seriesLabel = metric === "arr" ? "ARR (annualized)" : "MRR";
  const lineStart = metric === "arr" ? "#06B6D4" : "#EC4899";
  const lineEnd = metric === "arr" ? "#3B82F6" : "#8B5CF6";

  return (
    <div className="space-y-3">
      <div className="text-muted-foreground flex items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1">
          <span
            className="inline-block size-2 rounded-full"
            style={{ background: `linear-gradient(90deg, ${lineStart}, ${lineEnd})` }}
          />
          {seriesLabel}
        </span>
      </div>
      <div className="w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="aspect-[760/250] h-auto w-full max-w-full"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`${seriesLabel} trend line chart`}
        >
          <defs>
            <linearGradient id={fillGradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lineStart} stopOpacity="0.32" />
              <stop offset="100%" stopColor={lineEnd} stopOpacity="0.04" />
            </linearGradient>
            <linearGradient id={lineGradientId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={lineStart} />
              <stop offset="100%" stopColor={lineEnd} />
            </linearGradient>
            <radialGradient id={dotGradientId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="45%" stopColor={lineStart} stopOpacity="0.95" />
              <stop offset="100%" stopColor={lineEnd} stopOpacity="1" />
            </radialGradient>
            <filter id={glowFilterId} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.4" result="blurred" />
              <feMerge>
                <feMergeNode in="blurred" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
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
                x={padding.left - 10}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {formatMoney(Math.round(tick.v))}
              </text>
            </g>
          ))}

          <path d={areaPath} fill={`url(#${fillGradientId})`} />
          <path
            d={linePath}
            fill="none"
            stroke={`url(#${lineGradientId})`}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {points.map((p) => (
            <g key={p.label}>
              <circle
                cx={p.x}
                cy={p.y}
                r="7"
                fill={lineEnd}
                fillOpacity="0.16"
                filter={`url(#${glowFilterId})`}
              />
              <circle cx={p.x} cy={p.y} r="4" fill={`url(#${dotGradientId})`} />
            </g>
          ))}

          {points.map((p) => (
            <text
              key={`x-${p.label}`}
              x={p.x}
              y={padding.top + chartH + 24}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px]"
            >
              {p.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}

