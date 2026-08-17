/**
 * Builds a same-route href with list filters and optional page (omitted when 1).
 */
export function buildListPageHref(
  path: string,
  options: {
    page?: number;
    q?: string;
    action?: string;
    actor?: string;
    severity?: string;
    date_from?: string;
    date_to?: string;
    organization?: string;
    subscription_status?: string;
    business_type?: string;
  } = {},
): string {
  const p = new URLSearchParams();
  const q = options.q?.trim();
  const action = options.action?.trim();
  const actor = options.actor?.trim();
  const severity = options.severity?.trim();
  const dateFrom = options.date_from?.trim();
  const dateTo = options.date_to?.trim();
  const org = options.organization?.trim();
  const status = options.subscription_status?.trim();
  const businessType = options.business_type?.trim();
  if (q) p.set("q", q);
  if (action) p.set("action", action);
  if (actor) p.set("actor", actor);
  if (severity) p.set("severity", severity);
  if (dateFrom) p.set("date_from", dateFrom);
  if (dateTo) p.set("date_to", dateTo);
  if (org) p.set("organization", org);
  if (status) p.set("subscription_status", status);
  if (businessType) p.set("business_type", businessType);
  if (options.page != null && options.page > 1) {
    p.set("page", String(options.page));
  }
  const qs = p.toString();
  return qs ? `${path}?${qs}` : path;
}
