/**
 * Sent-only to Laravel when the URL implies “no vertical scope” but an empty
 * `vertical` query would otherwise mean “all registry keys”.
 */
export const PLATFORM_ANALYTICS_EMPTY_VERTICAL_SENTINEL = "__platform_analytics_none__";

export type ParsedVerticalParam = string[] | null | "empty_query";

/**
 * `null` → omit `vertical` query (all registered verticals).
 * `"empty_query"` → explicit empty `vertical=` (must not widen to “all”).
 */
export function parseVerticalSearchParam(
  raw: string | string[] | undefined,
): ParsedVerticalParam {
  if (raw === undefined) return null;
  const joined = Array.isArray(raw) ? raw.join(",") : String(raw);
  const parts = joined.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return "empty_query";
  return parts;
}

/**
 * Keys to send on the dashboard/growth overview API (comma-separated `vertical`).
 * Returns `undefined` to mean “all registry verticals”.
 */
export function verticalKeysForOverviewApi(
  parsed: ParsedVerticalParam,
  registryKeys: string[],
): string[] | undefined {
  const registry = new Set(registryKeys);
  if (parsed === null) return undefined;
  if (parsed === "empty_query") {
    return [PLATFORM_ANALYTICS_EMPTY_VERTICAL_SENTINEL];
  }
  const matched = parsed.filter((k) => registry.has(k));
  if (matched.length > 0) return matched;
  return parsed;
}
