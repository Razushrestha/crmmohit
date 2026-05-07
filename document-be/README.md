# SmartDocs Backend (`document-be`)

Laravel 13 backend service for SmartDocs Portal.

## Stack

- Laravel 13 (PHP 8.3+)
- MySQL 8 (Aiven managed, SSL required)
- Redis 7+ (local dev; managed in prod)
- Cloudflare R2 (S3-compatible) for file storage
- Twilio for SMS, Laravel Notifications for email (provider-agnostic)
- Sanctum for auth, `spatie/laravel-permission` for RBAC
- Multi-tenant from day one (`organization_id` scoped)

## Prerequisites

- PHP 8.3+
- Composer 2.x
- Redis (local): `brew install redis && brew services start redis`
- MySQL: already provisioned on Aiven

Verify:

```bash
php -v
composer --version
redis-cli ping    # PONG
```

## First-time setup

From `document-be`:

```bash
composer install

php artisan vendor:publish --provider="Laravel\\Sanctum\\SanctumServiceProvider"
php artisan vendor:publish --provider="Spatie\\Permission\\PermissionServiceProvider"

php artisan key:generate
php artisan migrate
php artisan db:seed
```

The two `vendor:publish` calls drop the Sanctum and spatie permission migrations into `database/migrations`. Our Batch 1 migrations (organizations, users, audit_logs) are already in place. `routes/api.php` is already wired into `bootstrap/app.php`, so there is no need to run `php artisan install:api`.

## Run

```bash
php artisan serve
php artisan queue:listen --tries=3 --timeout=90
```

## Test

```bash
php artisan test
```

Tests run against SQLite in-memory. The OTP store is swapped for an in-memory array, and an OTP dispatcher spy captures generated codes so tests never hit Redis, Twilio, or real mail.

## Troubleshooting

### `SQLSTATE[HY000] [1045] Access denied` on `php artisan migrate`

This means Aiven received the connection and the user exists, but the password or IP-allowlist rejected it. The app code and TLS handshake are not the issue — verified with a direct PDO probe.

1. Open the [Aiven console](https://console.aiven.io) → your MySQL service → *Overview*.
2. Copy `Service URI` values for `User`, `Password`, `Host`, `Port`, `Database` and replace the matching `DB_*` values in `.env` verbatim (copy-paste — no quotes).
3. Under *Allowed IP addresses*, make sure your current public IP is allow-listed (or temporarily set `0.0.0.0/0` for dev). Aiven reports your blocked IP in the error message.
4. Re-run `php artisan migrate`.

If you want to pin the Aiven CA for strict TLS verification:

```bash
mkdir -p storage/certs
# download ca.pem from Aiven console > CA certificate
mv ~/Downloads/ca.pem storage/certs/aiven-ca.pem
```

```env
MYSQL_ATTR_SSL_CA=storage/certs/aiven-ca.pem
```

### PHP 8.5 `PDO::MYSQL_ATTR_*` deprecation notices

Resolved. `config/database.php` delegates to `App\Support\Database\MysqlPdoOptions`, which prefers the `Pdo\Mysql::ATTR_*` constants when running on PHP 8.5+ and only touches the legacy constants on older PHP versions.

## Seed data

`DatabaseSeeder` calls:

- `RolesAndPermissionsSeeder` - admin, broker, operations, primary_applicant, secondary_applicant roles + permission matrix on the `sanctum` guard
- `DemoOrganizationSeeder` - creates a demo organization and an admin user you can log in as

Admin credentials come from env overrides:

```
SEED_ADMIN_EMAIL=admin@smartdocs.local
SEED_ADMIN_NAME="SmartDocs Admin"
SEED_ADMIN_PASSWORD=ChangeMe!123
```

## Batch 1 API surface

All endpoints return the canonical envelope `{ data, meta, error }`.

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET  | `/api/v1/health` | public | Liveness probe |
| POST | `/api/v1/auth/login` | public | Internal email/password login |
| POST | `/api/v1/auth/otp/request` | public | Request OTP via `email` or `sms` channel |
| POST | `/api/v1/auth/otp/verify` | public | Verify OTP, returns Sanctum token |
| POST | `/api/v1/auth/logout` | bearer | Revokes the current token |
| GET  | `/api/v1/me` | bearer | Authenticated user profile, role, organization |

### Auth envelope examples

Login request:

```json
POST /api/v1/auth/login
{
  "email": "admin@smartdocs.local",
  "password": "n"
}
```

Login / OTP verify response:

```json
{
  "data": {
    "token": "1|xxxxxxxxxxxxxxxx",
    "token_type": "Bearer",
    "user": {
      "id": "<uuid>",
      "email": "admin@smartdocs.local",
      "roles": ["admin"],
      "organization": { "id": "<uuid>", "name": "SmartDocs Demo", "slug": "smartdocs-demo" }
    }
  },
  "meta": null,
  "error": null
}
```

OTP request payload:

```json
POST /api/v1/auth/otp/request
{
  "channel": "email",
  "identifier": "client@example.com"
}
```

OTP verify payload:

```json
POST /api/v1/auth/otp/verify
{
  "channel": "email",
  "identifier": "client@example.com",
  "code": "123456"
}
```

## Security notes

- OTP codes are hashed (bcrypt) and stored in Redis with a 10 minute TTL.
- OTP rate limiter: max 3 requests per identifier per hour (configurable in `config/smartdocs.php`).
- OTP max attempts: 5 per code; lockout clears code on exceed.
- Route-level throttles on login, otp/request, otp/verify (keyed by identifier + IP).
- Audit log rows are written for every auth event (`auth.login.succeeded`, `auth.login.failed`, `auth.otp.requested`, `auth.otp.throttled`, `auth.otp.verified`, `auth.otp.failed`, `auth.logout`).
- Tenant context middleware runs after `auth:sanctum` and sets `organization_id` on the `TenantContext` singleton, which is applied as a global Eloquent scope for tenant-aware models.

## Project layout (standards-aligned)

```
app/
  Actions/Auth/             Login, RequestOtp, VerifyOtp, Logout (use-cases)
  Services/
    Audit/                  AuditLogger
    Otp/                    OtpService, OtpDispatcher, results + Storage/
  Domain/Enums/             UserRole, UserType, ActorType, OtpChannel, AuditAction
  Http/
    Controllers/Api/V1/     versioned endpoints
    Requests/Auth/          LoginRequest, RequestOtpRequest, VerifyOtpRequest
    Middleware/             SetRequestAccessContext (org + platform RBAC)
    Resources/              UserResource
  Models/                   Organization, User, AuditLog
  Notifications/            OtpCodeNotification
  Providers/                AppServiceProvider (bindings + rate limiters)
  Support/
    Concerns/               BelongsToOrganization
    Tenancy/                TenantContext
config/smartdocs.php        OTP, uploads, retention, Twilio, tenancy
database/
  factories/                Organization, User factories
  migrations/               organizations, users, audit_logs (+ Laravel/Sanctum/Spatie)
  seeders/                  DatabaseSeeder, RolesAndPermissionsSeeder, DemoOrganizationSeeder
routes/api.php
tests/
  Feature/Auth/             Login, Otp, Me
  Support/                  RecordingOtpDispatcher
```

## Standards references

- Product scope: `../docs/product-requirements.md`
- Backend architecture: `../docs/rules/backend/01-architecture.md`
- Backend patterns: `../docs/rules/backend/02-design-patterns.md`
- Security and audit: `../docs/rules/backend/03-security-audit.md`
- Testing: `../docs/rules/backend/04-testing.md`
- Foundational decisions: `../docs/adr/2026-04-24-foundational-decisions.md`
