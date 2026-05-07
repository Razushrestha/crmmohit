# Tenant user profile (self-service)

> **Scope:** Staff and applicant `User` records under `tenant.context` — **not** platform operators’ cross-tenant tools.

## API (Laravel `document-be`)

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/v1/me` | Current user + org summary (`UserResource`). |
| `PATCH` | `/api/v1/me` | Update `name`, `phone` (validated, optional phone cleared with empty string). **Email is not** mutable here (admin / verification flow TBD). |
| `PUT` | `/api/v1/me/password` | Change password: `current_password`, `password`, `password_confirmation`. **Only** if `UserPolicy::changePassword` passes (user must have a non-empty password hash). Throttle: 6/min. |

**Middleware:** `auth:sanctum`, `SetRequestAccessContext` (alias `tenant.context` on routes).

**Patterns:**

- **Form requests:** `UpdateMeRequest`, `ChangePasswordRequest` — validation + `authorize()` calling `UserPolicy` (`updateProfile` / `changePassword`).
- **Actions:** `UpdateUserProfile`, `ChangeUserPassword` — DB transaction, `AuditLogger` with `user.updated` (before/after name & phone) and `user.password_changed` (no password material in `before_state` / `after_state`).
- **Controller:** `MeController` — orchestration only; delegates to actions.

**Security notes:**

- Self-only: policy compares actor and subject `id` for profile; password change additionally requires a stored password (blocks typical OTP-only external users).
- Current password checked with `Hash::check` before re-hash.
- Rate limits on mutating routes reduce online guessing.

## BFF (`document-fe`)

- **`GET` / `PATCH` `/api/auth/me`** — session required; `PATCH` rewrites the signed session cookie with the updated `user` from Laravel.
- **`PUT` `/api/auth/password`** — same; token string unchanged; user projection refreshed.
- **Browser** never calls Laravel with the bearer token; only server route handlers use `authApi.*`.

## UI

- **`/settings/profile`** — account card (`ProfileForm`) and security card (`ChangePasswordForm` for `user_type === "internal"`).
- **Nav** — sidebar “Profile” + user dropdown link.

See `tests/Feature/Auth/ProfileTest.php` (backend) for regression coverage.
