import { authApi } from "@/lib/api/auth.api";
import { fail, ok, unexpected } from "@/lib/api/bff";
import { ApiError } from "@/lib/api/errors";
import { platformApi } from "@/lib/api/platform.api";
import { clearSession, getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

type PlatformAlert = {
  id: string;
  action: string;
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  organization_name: string | null;
  created_at: string | null;
  href: string;
};

function labelForAction(action: string): string {
  const compact = action.replaceAll(".", " ").replaceAll("_", " ").trim();
  if (compact.length === 0) return "Platform event";
  return compact.charAt(0).toUpperCase() + compact.slice(1);
}

export async function GET(): Promise<Response> {
  const session = await getSession();
  if (!session) {
    return fail(
      new ApiError({
        status: 401,
        code: "unauthenticated",
        message: "You are not signed in.",
      }),
    );
  }

  try {
    const [logs, mentionNotifications, supportTickets] = await Promise.all([
      platformApi.listAuditLogs(session.token, { perPage: 60, page: 1 }),
      authApi.notifications(session.token, { per_page: 10, page: 1 }).catch(() => null),
      platformApi.listSupportTickets(session.token, {
        perPage: 20,
        status: "not_started",
      }).catch(() => null),
    ]);

    const requestAndEscalationAlerts: PlatformAlert[] = logs.items
      .filter(
        (item) =>
          item.action.startsWith("request.") ||
          item.severity === "warning" ||
          item.severity === "critical",
      )
      .map((item) => ({
        id: `audit:${item.id}`,
        action: item.action,
        severity: item.severity,
        title: labelForAction(item.action),
        message: item.summary?.trim() || "Platform activity detected.",
        organization_name: item.organization?.name ?? null,
        created_at: item.created_at ?? null,
        href: `/audit?action=${encodeURIComponent(item.action)}`,
      }));

    const mentionAlerts: PlatformAlert[] =
      mentionNotifications?.items?.map((item) => ({
        id: `mention:${item.id}`,
        action: item.type,
        severity: "info" as const,
        title: item.title || "Notification",
        message: item.message || "You have a new notification.",
        organization_name: null,
        created_at: item.created_at ?? null,
        href: item.action_url || "/audit",
      })) ?? [];

    const supportAlerts: PlatformAlert[] =
      supportTickets?.items?.map((item) => ({
        id: `support:${item.id}`,
        action: "support.ticket_created",
        severity: item.priority === "high" || item.is_escalated ? "critical" : "warning",
        title: `New support ticket (${item.priority})`,
        message: item.subject,
        organization_name: item.organization?.name ?? null,
        created_at: item.created_at ?? null,
        href: "/support-console",
      })) ?? [];

    const items = [...supportAlerts, ...requestAndEscalationAlerts, ...mentionAlerts]
      .sort((a, b) => {
        const aTs = a.created_at ? Date.parse(a.created_at) : 0;
        const bTs = b.created_at ? Date.parse(b.created_at) : 0;
        return bTs - aTs;
      })
      .slice(0, 20);

    return ok({
      items,
      meta: {
        total: items.length,
        unread: items.length,
      },
    });
  } catch (error) {
    if (error instanceof ApiError && error.isAuth) {
      await clearSession();
      return fail(error);
    }
    if (error instanceof ApiError) {
      if (error.status === 403) {
        return ok({
          items: [],
          meta: { total: 0, unread: 0 },
        });
      }
      return fail(error);
    }
    return unexpected(error);
  }
}
