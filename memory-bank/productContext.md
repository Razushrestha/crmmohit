# Product context

## Why this exists

Reduce friction and risk in **document collection** for mortgage/finance: tracked requests, reminders, client portal access, broker review, and an **immutable audit** story for compliance.

## Actors

| Actor | App | Notes |
|-------|-----|--------|
| Broker / org admin / operations | `document-fe` | Tenant-scoped; roles: `admin`, `broker`, `operations`, etc. (Spatie) |
| Applicants (primary/secondary) | Public **portal** + OTP | Token-bound; not full tenant members |
| Platform operators (SmartDocs staff) | `document-ad-fe` | `is_platform` users; cross-tenant **read** APIs; **impersonation** via `X-Acting-Organization-Uuid` for support |

## User experience goals

- Tenant app: fast dashboard, clear request state, shadcn-style shell.
- Admin app: same UX language as tenant where possible; permission-gated nav (org list, audit log, platform team, access page).
- Errors: structured, actionable; no leaking internal details to clients.

## Related docs

- Tenant security & org RBAC: `docs/architecture/organization-rbac-and-security.md`
- Platform RBAC: `docs/architecture/platform-rbac.md`
