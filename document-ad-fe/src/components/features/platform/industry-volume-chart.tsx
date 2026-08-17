type IndustryPoint = {
  segment: string;
  count: number;
};

const BAR_COLORS = ["#8B5CF6", "#38BDF8", "#FB7185", "#F59E0B", "#22C55E", "#6366F1"];

function toPercent(value: number, total: number): string {
  if (total <= 0) return "0%";
  return `${Math.round((value / total) * 100)}%`;
}

export function IndustryVolumeChart({ data }: { data: IndustryPoint[] }) {
  if (data.length === 0) {
    return <p className="text-muted-foreground text-sm">No industry data available.</p>;
  }

  const maxValue = Math.max(1, ...data.map((row) => row.count));
  const total = data.reduce((sum, row) => sum + row.count, 0);
  const chartHeight = 220;
  const barWidth = 72;
  const gap = 36;
  const leftPadding = 28;
  const rightPadding = 20;
  const bottomPadding = 68;
  const topPadding = 18;
  const width = leftPadding + rightPadding + data.length * barWidth + (data.length - 1) * gap;
  const height = chartHeight + topPadding + bottomPadding;

  return (
    <div className="w-full rounded-xl border border-white/60 bg-slate-50/70 p-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="aspect-[640/288] h-auto w-full max-w-full"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Document Volume by Industry"
      >
          <defs>
            {data.map((row, index) => (
              <linearGradient
                key={row.segment}
                id={`industry-bar-${index}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={BAR_COLORS[index % BAR_COLORS.length]} stopOpacity="0.95" />
                <stop offset="100%" stopColor={BAR_COLORS[index % BAR_COLORS.length]} stopOpacity="0.7" />
              </linearGradient>
            ))}
          </defs>

          <rect
            x={0}
            y={0}
            width={width}
            height={height}
            rx={14}
            fill="#F3F4F6"
          />

          {data.map((row, index) => {
            const normalizedHeight = Math.max(12, (row.count / maxValue) * chartHeight);
            const x = leftPadding + index * (barWidth + gap);
            const y = topPadding + (chartHeight - normalizedHeight);
            const pct = toPercent(row.count, total);
            return (
              <g key={row.segment}>
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={normalizedHeight}
                  rx={8}
                  fill={`url(#industry-bar-${index})`}
                />
                <text
                  x={x + barWidth / 2}
                  y={topPadding + chartHeight + 30}
                  textAnchor="middle"
                  className="fill-slate-700 text-[11px] font-medium"
                >
                  {row.segment}
                </text>
                <text
                  x={x + barWidth / 2}
                  y={topPadding + chartHeight + 48}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px]"
                >
                  {pct}
                </text>
              </g>
            );
          })}
        </svg>
    </div>
  );
}
