# System patterns

## Monorepo layout

| Path | Role |
|------|------|
| `document-be/` | Laravel 11+ API, Spatie permissions, Sanctum, policies, `SetRequestAccessContext` (`tenant.context` middleware) |
| `document-fe/` | Next.js tenant/broker app (default dev **:3000**) |
| `document-ad-fe/` | Next.js **platform admin** (default dev **:3001**), BFF, signed session cookie (separate from tenant) |
| `docs/` | Architecture + `docs/rules/*` + `project-standards.md` |
| `memory-bank/` | This Cursor Memory Bank (read at task start) |

## Multi-tenancy and platform

- **Org scope**: `BelongsToOrganization` + `TenantContext`; **platform API paths** use `AccessScope::PlatformUnrestricted` for cross-tenant reads only where implemented.
- **Act-as-tenant**: `X-Acting-Organization-Uuid` + `platform.tenants.impersonate`; see `SetRequestAccessContext` and `DocumentRequestPolicy`.
- **Platform API prefix**: `/api/v1/platform/*` — split by `can:` permission (not one blanket middleware for all sub-routes). Examples:
  - `GET .../platform/organizations` — `platform.tenants.read`
  - `GET .../platform/audit-logs` — `platform.audit.view`
  - `GET .../platform/operator-users` — `platform.operators.view`

## Platform roles (Spatie; see `RolesAndPermissionsSeeder`)

- `system_operator` — read + impersonate + audit + operators directory (as seeded).
- `platform_viewer` — tenant directory read only.
- `platform_auditor` — read + global audit + operator list; **no** impersonation.

**Canonical permission strings** mirror `App\Domain\Enums\AppPermission` in:

- `document-ad-fe/src/lib/permissions.ts` (and tenant `document-fe` for shared enum values).

## Frontends

- **BFF** in Next: browser calls same-origin `/api/*`, server forwards to Laravel with Bearer from session.
- **Admin UI**: shadcn sidebar shell; nav items use **permission** filters (`config/navigation.ts` + `user`).
- **API remains authoritative** — client checks are for UX only.

## Testing

- Laravel: `php artisan test`; platform coverage under `tests/Feature/Platform/`.
- FEs: `pnpm typecheck` / `pnpm lint` in each app; feature tests as per `docs/project-standards.md`.

## When adding platform features

1. Add/extend `AppPermission` and `UserRole` in Laravel; run `RolesAndPermissionsSeeder` (or sync) in each env.
2. Route: `can:permission` + controller `abort_unless` for `isPlatformOperator()` and capability.
3. `document-ad-fe`: `AppPermission` mirror, `platform.api.ts` + zod schema, nav + page or gate.
