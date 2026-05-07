# Organization-level architecture: users, RBAC, and security

> **Scope:** SmartDocs Portal (`document-be` + BFF in `document-fe`)  
> **Status:** as implemented in the repository (not a future-state wishlist)

This document defines how **tenants (organizations)**, **users**, **role-based access control (RBAC)**, and **security boundaries** fit together.

---

## 1. Tenant model: organization

- **Entity:** `Organization` is the top-level **tenant** for all broker-facing and operations-facing data.
- **Keys:** `organizations` table uses a numeric primary key internally; public APIs expose **`uuid`** (never raw integer org IDs in JSON intended for clients).
- **User membership:** org-scoped staff and applicants have a non-null `organization_id` (one org at a time; multi-org membership is not a first-class concept in the current schema). **Platform operators** use `is_platform` and typically **null** `organization_id` (see [platform-rbac.md](platform-rbac.md)).
- **Data isolation:** domain models that are tenant-owned use `BelongsToOrganization` and **must** be accessed with **tenant context** set (see §4) so queries are scoped to the authenticated user’s organization.

**Implication:** “Organization-level architecture” in this product means **one logical boundary per `Organization`**, with **no cross-tenant data** visible through normal API flows.

---

## 2. User dimensions (beyond RBAC)

Each `User` combines **three** concepts:

| Dimension | Purpose | Implementation |
|----------|---------|-----------------|
| **Organization** | Tenant | `users.organization_id` |
| **User type** | Internal (staff) vs external (applicant) | `UserType` enum: `internal` / `external` |
| **Spatie role** | RBAC (what they may do) | `HasRoles` (`guard: sanctum`); `UserRole` enum maps to string role names |

- **Internal** users: admin, broker, operations — use password login (and other internal auth flows as implemented).
- **External** users: primary/secondary applicants — **OTP** flows, tied to a channel (`email` / `sms`).

RBAC (permissions) is **not** a substitute for `user_type`: policies and product rules use **roles** (`admin`, `broker`, …) and **org scoping** together. Applicant roles exist for permission-matrix completeness; **applicant** traffic for filling documents is also exposed through the **portal** (§5), not only Sanctum.

---

## 3. RBAC: Spatie permissions + roles

### 3.1 Package

- **spatie/laravel-permission** with **guard** `sanctum`.
- Permissions are **string** keys (e.g. `requests.review`, `documents.view`); see `RolesAndPermissionsSeeder`.

### 3.2 Role enum (`UserRole`)

| Role | Typical use |
|------|-------------|
| `admin` | Full org administration (org settings, users, all requests) |
| `broker` | Create and drive document requests, review documents |
| `operations` | Org-wide read/update as allowed by policy (e.g. view, limited edits; **not** the same as broker for review) |
| `system_operator` | Cross-tenant **platform** permissions (`platform.tenants.*`); not a substitute for org `admin` inside a tenant (see [platform-rbac.md](platform-rbac.md)) |
| `primary_applicant` / `secondary_applicant` | Applicant capabilities when modeled as `User` (e.g. OTP) |

`UserRole::internal()` vs `external()` classifies which enum cases are staff vs applicant.

### 3.3 Permission matrix (seeded defaults)

- **Admin:** all seeded permissions (organizations, users, requests, documents, audit).
- **Broker:** request + document operations aligned with day-to-day broker work (create/update/review, etc.).
- **Operations:** stricter slice (e.g. view/audit, update where policy allows) — see seeder for exact list.

**Enforcement path:** `Permission` records exist for **coarse** checks (middleware, `can:permission`, future UI toggles). **Object-level** rules (same organization, state of request, “assigned broker” nuances) are enforced in **Laravel Policies** and controllers using `author()` / `$user->can(...)`, not by permission string alone.

---

## 4. Isolation: tenant context + global scope

### 4.1 `TenantContext`

- Request-scoped service: holds **current org id** (`?int`) for the life of a single HTTP request.
- **Set by** `SetRequestAccessContext` **middleware** (alias `tenant.context` on routes) from the authenticated user, optional **`X-Acting-Organization-Uuid`** (platform users with `platform.tenants.impersonate`), and `RequestAccessContext` / `AccessScope` for **fail-closed** `BelongsToOrganization` scoping; see [platform-rbac.md](platform-rbac.md).

### 4.2 `BelongsToOrganization` trait

- On **read:** adds a **global scope** that filters by `organization_id` from `TenantContext` and **`RequestAccessContext`** (when initialized). Platform routes that need a global org list set **`PlatformUnrestricted`** only for permitted handlers; otherwise scoping is **denied** if there is no valid org, so a missing context does not strip the `WHERE` and leak rows.
- On **create:** can auto-fill `organization_id` from `TenantContext` when the column is empty.
- **Policies** still must enforce **row-level** rules (e.g. `DocumentRequestPolicy::sameOrg` comparing `$user->organization_id` to the model’s `organization_id`).

### 4.3 ADR #7 (broker / operations scope)

Internal broker scope is **org-wide**: internal users in an org are intended to see the same **pool of document requests** for that org; finer restrictions (e.g. assigned broker) are product/policy decisions, not a second “tenant” layer in the database.

---

## 5. Two authentication surfaces

### 5.1 Internal API: Laravel Sanctum + BFF

- **Routes:** `auth:sanctum` + `tenant.context` on the protected `api/v1/*` group (see `routes/api.php`).
- **Client:** `document-fe` BFF (Next.js) holds the session, forwards **`Authorization: Bearer <token>`** to Laravel; **tokens do not** live in browser JS for the staff app in the same way a raw API key would (session cookie to BFF pattern).
- **Logout:** `POST /auth/logout` is authenticated and tenant-scoped.

### 5.2 Applicant portal: stateless portal token (not Sanctum)

- **Routes:** `api/v1/portal/requests/{request}/*` under `portal.access` (see `EnsurePortalAccess`).
- **No** `User` session for the applicant: authentication is a **signed, time-bounded** token.
- **Mechanism:** `PortalTokenService` — HMAC over `request-uuid:expiry` with `APP_KEY` (see class docblock in code). **Cannot be forged** without the app secret; **cannot be replayed** past expiry; **bound to one** `DocumentRequest` UUID.
- **Transport:** `Authorization: Portal <token>` (preferred) or `?token=` for first page load; middleware loads `DocumentRequest` and attaches it as `portalRequest`.

This split is **by design:** staff share a tenant context; applicants only ever access **one** document request (plus nested documents) through a **capability URL**.

---

## 6. Authorization layers (defense in depth)

1. **Middleware:** `auth:sanctum` (staff), `tenant.context` (org resolution), `portal.access` (portal), throttling on sensitive routes.
2. **Route model binding:** `DocumentRequest`, `Document`, etc. by **uuid** — no trusting raw IDs from the client.
3. **Policies:** e.g. `DocumentRequestPolicy`, `DocumentPolicy`, `TemplatePolicy` — **same-org** checks and **role** checks (e.g. `hasRole('admin')` vs `hasAnyRole([...])`).
4. **Form requests / validation:** all mutating payloads validated.
5. **Audit:** state-changing operations logged (see `docs/rules/backend/03-security-audit.md` and `AuditLogger` usage).

**Deny by default:** if a policy method is not satisfied, access is `403` (or the route is unreachable).

---

## 7. Security properties summary

| Topic | Behavior |
|-------|----------|
| **Cross-tenant access** | Default: blocked by org id on user + policy checks + `BelongsToOrganization` + `TenantContext` + `RequestAccessContext`. **Platform** users use explicit `platform.tenants.*` and optional `X-Acting-Organization-Uuid` (see [platform-rbac.md](platform-rbac.md)). |
| **Staff session** | Sanctum bearer tokens; organization bound at login. |
| **Portal** | No org-wide data; one request per token; archived requests rejected. |
| **Secrets** | `APP_KEY` for portal HMAC; no long-lived public portal secrets in client code. |
| **File access** | Private object storage; **presigned** GET/PUT with short TTL; malware scan gate for download (product rules). |
| **Rate limits** | Throttle on auth, OTP, bulk operations, presign endpoints, portal (see `routes/api.php`). |

---

## 8. Platform (system) administration

**Detail:** [platform-rbac.md](platform-rbac.md) (middleware `SetRequestAccessContext`, `AccessScope`, `RequestAccessContext`, platform routes, acting-org header).

This section is about **SmartDocs the product** vs **your cloud account** (AWS, Vercel, DBAs), and the **in-app** platform role.

### 8.1 What exists in the app today

- **`UserRole::SystemOperator`** (Spatie role `system_operator`) with `platform.tenants.read` and `platform.tenants.impersonate`. Platform users have **`users.is_platform`** and typically **null** `organization_id` (dedicated support accounts; not a substitute for an org `admin` inside a tenant).
- **Platform API** — e.g. `GET /api/v1/platform/organizations` to list (and show) all organizations, guarded by Sanctum + `can:platform.tenants.read` + `SetRequestAccessContext` (so `BelongsToOrganization` is **unrestricted** only on that path when permitted).
- **Act-as-tenant (support / impersonation)** — `X-Acting-Organization-Uuid: <org uuid>` on regular `/api/v1/*` routes when the user has `platform.tenants.impersonate`; middleware sets `TenantContext` to that org. Policies must allow the operator for each resource (e.g. `DocumentRequestPolicy` for list/view). **Mutations** still follow org role rules where not explicitly extended; platform is not a blanket “do anything in any org.”
- The role **`admin`** remains an **organization administrator**: same Spatie stack as other roles, bound to `users.organization_id` and normal `tenant.context` + policies, **within** that tenant.
- **Cross-org user lookup** (`User::withoutGlobalScope('organization')` in login/OTP) is for **authentication** only, not cross-tenant data access. After login, `TenantContext` is set; scoped models use **`RequestAccessContext`** so a missing or invalid platform scope does **not** return all rows.

**Implication:** **Org admin** is the highest day-to-day role **per tenant**. **System operators** are a separate, explicit identity for cross-tenant **reads** and controlled **act-as-tenant** support. **Infrastructure** (DB, keys, workers) still has powers no app role can model.

### 8.2 What is platform-level outside the app (still true)

| Concern | Typical owner | Notes |
|--------|----------------|--------|
| **Database** (all orgs) | DBA / DevOps | Direct SQL, backups, retention — not the staff UI. |
| **`APP_KEY` rotation** | Ops | Breaks old portal links until tokens reissued. |
| **Object storage (R2/S3)** | Ops | Bucket policy, CORS, lifecycle. |
| **Queue workers, Redis, mail** | Ops | Affects all tenants. |
| **Create/delete organizations** | Migrations, seeders, or custom scripts / future platform UI | Product may add org lifecycle here. |

### 8.3 Roadmap (product / security)

- **Audit** — log every `X-Acting-Organization-Uuid` use and every platform list/show of tenant data (actor, org, endpoint).
- **Hardening** — 2FA, short sessions, IP allowlist for support consoles, fine-grained platform permissions (split read vs. mutate).
- **Break-glass writes** — only where policies explicitly allow platform operators; otherwise org roles remain required.

---

## 9. Operational notes (not strict code contracts)

- **`QUEUE_CONNECTION=sync`** in dev makes mail/listeners run **in-process**; long SMTP can **block** the HTTP request (see BFF upstream timeouts in `document-fe` env). Production should use a **real queue** + workers.
- **Spatie cache:** permission cache is cleared in seeders when roles change; deploy role changes with cache clear in mind.

---

## 10. Extension points (future)

- **Per-org feature flags** — today `retention_profile` and similar are on `organizations`; a dedicated settings table is a natural next step.
- **Multiple roles per user** — Spatie supports; product currently assumes **one** primary business role per internal user in many policies (`hasRole` / `hasAnyRole` as written).
- **Sub-teams inside an org** — not modeled; “assigned broker” is a **field** on `DocumentRequest`, not a second tenant.
- **Fine-grained entitlements** — new permissions in `RolesAndPermissionsSeeder` + policy wiring; keep policies as the place for “who in this org can touch this row in this state”.
- **In-app platform** — first slice exists (`system_operator`, platform routes, acting header); extend with **audit**, more permissions, and mutation policies as needed (see [platform-rbac.md](platform-rbac.md) and §8.3 above).

This document should be updated when new roles, permissions, a second tenant dimension, or platform surface area changes.
