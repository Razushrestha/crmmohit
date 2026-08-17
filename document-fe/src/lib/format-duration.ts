const DAY_SEC = 86_400;
const MONTH_SEC = 30 * DAY_SEC;

/**
 * Analytics-friendly durations from raw seconds (may be fractional averages).
 * Uses sec → min → hrs → days → months (30d) with small decimals where helpful.
 */
export function formatAdaptiveAnalyticsDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const s = seconds;
  if (s >= MONTH_SEC) {
    const mo = parseFloat((s / MONTH_SEC).toFixed(1));
    return `${mo} month${mo === 1 ? "" : "s"}`;
  }
  if (s >= DAY_SEC) {
    const d = parseFloat((s / DAY_SEC).toFixed(1));
    return `${d} day${d === 1 ? "" : "s"}`;
  }
  if (s >= 3600) {
    const h = parseFloat((s / 3600).toFixed(1));
    return `${h} hrs`;
  }
  if (s >= 60) {
    const m = parseFloat((s / 60).toFixed(1));
    return `${m} min`;
  }
  const sec = Math.max(0, Math.round(s));
  return `${sec} sec`;
}

/**
 * Compact duration label for dashboard/analytics KPIs (seconds from API).
 */
export function formatDurationSeconds(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const s = Math.round(seconds);
  if (s < 60) return `${s} sec`;
  if (s < 3600) {
    const m = Math.round(s / 60);
    return `${m} min`;
  }
  if (s < 86_400) {
    const h = Math.floor(s / 3600);
    const m = Math.round((s % 3600) / 60);
    return m > 0 ? `${h} h ${m} min` : `${h} h`;
  }
  const d = Math.floor(s / 86_400);
  const rem = s % 86_400;
  const h = Math.floor(rem / 3600);
  const m = Math.round((rem % 3600) / 60);
  if (h > 0 && m > 0) return `${d} d ${h} h ${m} min`;
  if (h > 0) return `${d} d ${h} h`;
  return `${d} d`;
}
