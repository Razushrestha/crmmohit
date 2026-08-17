# Platform (system) RBAC

> **Implements** cross-tenant operations for `system_operator` users.  
> **Complements** `docs/architecture/organization-rbac-and-security.md` (org tenant model).

## Goals

- **Explicit** platform operators (not a special case of org `admin`).
- **Fail closed** on tenant `BelongsToOrganization` when there is no valid scope (fixes the pre‑2026 hole where a null `TenantContext` implied **no** `WHERE` and could expose all rows on scoped models).
- **Two ways** to work:
  1. **Global platform APIs** — `GET /api/v1/platform/...` (no org filter on scoped Eloquent, guarded by `platform.tenants.*`).
  2. **Act-as-tenant** — same staff session with header `X-Acting-Organization-Uuid: <org uuid>` to set `TenantContext` for normal `/api/v1/*` routes (support / impersonation with audit expectations).

## Building blocks

| Piece | Role |
|-------|------|
| `users.is_platform` | Marks accounts that may use platform APIs and (with permission) acting-org scope. `organization_id` is **null** for dedicated platform accounts. |
| `UserRole::SystemOperator` | Spatie role `system_operator` with `platform.tenants.read` and `platform.tenants.impersonate` (support / L2). |
| `UserRole::PlatformViewer` | Spatie role `platform_viewer` with `platform.tenants.read` only (read-only directory access in admin + APIs). |
| `UserRole::PlatformAuditor` | Spatie role `platform_auditor` — `platform.tenants.read`, `platform.audit.view`, `platform.operators.view` (compliance: no impersonation). |
| `PlatformAuditView` / `PlatformOperatorsView` | See `AppPermission`; APIs `GET /api/v1/platform/audit-logs` and `GET /api/v1/platform/operator-users`. |
| `AccessScope` | `Scoping` (single org from user or header), `PlatformUnrestricted` (cross-tenant reads on `BelongsToOrganization` in platform handlers), `Denied` (no rows). |
| `RequestAccessContext` | Per-request; set by `SetRequestAccessContext` (alias `tenant.context` in routes). |
| `SetRequestAccessContext` | Replaces the old `ResolveOrganizationContext` — resolves scope from user + path + `X-Acting-Organization-Uuid`. |
| `BelongsToOrganization` | Uses `RequestAccessContext` + `TenantContext` for the global scope. |

## Platform super admin

- **Config** — `config('smartdocs.platform.super_admin_emails')` from env `PLATFORM_SUPER_ADMIN_EMAILS` (comma-separated; default includes `platform@smartdocs.local`).
- **Model** — `User::isPlatformSuperAdmin()` requires `is_platform` and a matching email (case-insensitive).
- **Authorization** — `Gate::before` grants every `App\Domain\Enums\AppPermission` string (Spatie permission names). It does **not** override policy abilities such as `view` on a model (e.g. templates still require org context + role).
- **API /me** — `platform_super_admin: true` and `permissions` lists all `AppPermission` values for UI. **Log out and back in** after deploy so the admin app session picks up the flag.

## HTTP surface

- **`GET /api/v1/platform/organizations`** (paginate) and **`GET /api/v1/platform/organizations/{organization}`** — read all organizations. Middleware: `auth:sanctum`, `SetRequestAccessContext`, `can:platform.tenants.read`. Controller re-checks `isPlatformOperator()`.

- **Acting as tenant** — any **`/api/v1/*`** call with `X-Acting-Organization-Uuid` and permission `platform.tenants.impersonate` sets `TenantContext` to that org. Policies must allow platform operators (see `DocumentRequestPolicy` for `view` / `viewAny` with impersonation).

## Mutations and support

- **Read path** is wired for `DocumentRequest` listing with impersonation. **Write** (transition, document review) still use existing role rules (`admin` / `broker`); a platform user **without** those roles will get **403** on mutation endpoints. Extend policies deliberately when product allows “break glass” support writes.

- **Audit** — log act-as-tenant usage in future work (header + endpoint + `auth()->id()`).

## Seeding

- `DemoOrganizationSeeder::seedPlatformOperator()` — optional account from `SEED_PLATFORM_EMAIL` / `SEED_PLATFORM_PASSWORD` (default `platform@smartdocs.local`, role `system_operator`).
- **Assigning `platform_viewer`** — create a user with `is_platform` true, `organization_id` null, assign `platform_viewer` in Spatie; use for billing / exec read-only. Re-run `RolesAndPermissionsSeeder` after deploy so the role row exists.

## See also

- `tests/Feature/Platform/PlatformOrganizationTest.php` — regression tests for list, broker forbidden, and acting header + request list.
