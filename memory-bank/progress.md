# Progress

*Last updated: 2026-04-27*

## Working (verified in repo)

- **document-be**: Org-scoped and portal flows; **platform** list/show orgs, audit log index, operator user index; `SetRequestAccessContext`; feature tests including `PlatformExtendedApiTest` + `PlatformOrganizationTest`.
- **document-ad-fe**: Shadcn dashboard shell; sidebar, header, breadcrumbs; `PlatformSidebar`, login BFF, org list/detail; **Audit** + **Platform team** pages behind permissions; **Access** page (roles + permissions); permission helpers in `lib/permissions.ts`.
- **document-fe**: Tenant broker app; shared `AppPermission` constants include platform keys for type parity.
- **Docs**: `docs/architecture/platform-rbac.md`, `organization-rbac-and-security.md`, `CLAUDE.md`, `project-standards.md`.
- **Phase 1 + 2 additions (platform)**:
  - Org lifecycle now includes subscription fields (`subscription_status`, `subscription_plan`, `plan_monthly_price_cents`, `billing_cycle`, `trial_ends_at`, `subscribed_at`, `subscription_canceled_at`, `suspended_at`, `health_score`) plus filters and suspend/reactivate APIs.
  - Executive dashboard API: `GET /api/v1/platform/dashboard/overview` with KPIs, industry segmentation, and 6-month trends.
  - Admin UI now shows dashboard KPIs and org subscription/seat controls in create/edit/detail/list pages.
- **Phase 3+ module APIs (platform)**:
  - `GET /api/v1/platform/subscriptions/overview`
  - `GET /api/v1/platform/ocr/overview`
  - `GET /api/v1/platform/compliance/overview`
  - `GET /api/v1/platform/support/overview`
  - `GET /api/v1/platform/growth/overview`
  - `GET/PATCH /api/v1/platform/config` backed by `platform_settings` table
- **Admin UI modules**:
  - `/subscriptions`, `/ocr-operations`, `/compliance`, `/config`, `/support-console`, `/growth`
  - New config form + navigation entries wired to permissions.

## In progress / next

- **Platform admin — next batch**: template engine + staged release controls + vertical cloning workflows.
- **Tenant** deep RBAC in UI: deferred until after platform tranche (unless re-prioritized).
- **Audit**: optional future explicit logging of act-as-tenant (noted in `platform-rbac.md`).

## Known gaps (product, not blockers for dev)

- Platform **writes** (e.g. org create/suspend) not generally exposed; add permissions + policy when product defines them.
- `document-ad-fe` build in CI may require `BACKEND_URL` + `SESSION_SECRET` for prerender (see previous agent notes).

## How to test quickly

- Backend: `cd document-be && php artisan test tests/Feature/Platform/`
- Admin: `cd document-ad-fe && pnpm typecheck && pnpm lint`
