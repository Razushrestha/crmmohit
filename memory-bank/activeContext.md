# Active context

*Last updated: 2026-04-27*

## Current focus

- **Platform phase 1 + 2 delivered**: tenant lifecycle + subscription ops and executive command dashboard.
- **Platform phase 3+ module baseline delivered**: OCR operations, compliance hub, product config center, support console, and growth analytics are now live in platform API + admin UI.
- **Platform admin** (`document-ad-fe`) now surfaces org subscription/seat controls, dashboard KPIs, and cross-module operational pages.
- **Tenant** (`document-fe`) full RBAC UI: later unless re-prioritized.

## Baseline to preserve

- Platform permissions: `platform.tenants.read`, `platform.tenants.impersonate`, `platform.audit.view`, `platform.operators.view`.
- APIs: `GET /api/v1/platform/audit-logs`, `GET /api/v1/platform/operator-users`.
- Role `platform_auditor`: audit + team + org read, no impersonation.
- `document-fe`: enum parity for new `AppPermission` strings only.

## Next

- Phase 4+: industry template engine + staged rollout controls + rollback UI.
- Backfill external observability/ticketing integrations for support-load and uptime metrics.
- Re-sync `RolesAndPermissionsSeeder` when adding permissions in production.
