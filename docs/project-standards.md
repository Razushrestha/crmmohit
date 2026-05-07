# SmartDocs Portal - Project Standards

> Authoritative engineering standards for SmartDocs Portal.
> Applies to humans and AI assistants (Cursor + Claude).
> Last updated: 2026-04-25

---

## 1. Product Overview

SmartDocs Portal is a secure document workflow platform for mortgage/finance operations with request tracking, client uploads, broker review, reminders, and audit trails.

Core capabilities:
- Internal dashboard for brokers/admin/operators
- Client portal with OTP login
- File upload and review workflows
- Reminder automation and status tracking
- Compliance-grade audit logging

---

## 2. Repository Structure

```text
document-software/
├── CLAUDE.md
├── memory-bank/          # Cursor Memory Bank (activeContext, progress, patterns)
├── docs/
│   ├── project-standards.md
│   └── rules/
│       ├── 01-architecture.md                 # cross-cutting rules
│       ├── 02-design-patterns.md              # cross-cutting rules
│       ├── 03-security-audit.md               # cross-cutting rules
│       ├── 04-testing.md                      # cross-cutting rules
│       ├── frontend/
│       │   ├── 01-architecture.md
│       │   ├── 02-design-patterns.md
│       │   ├── 03-security.md
│       │   └── 04-testing.md
│       └── backend/
│           ├── 01-architecture.md
│           ├── 02-design-patterns.md
│           ├── 03-security-audit.md
│           └── 04-testing.md
├── document-fe/   # Next.js broker/tenant app
├── document-ad-fe/   # Next.js platform admin (system operators, cross-tenant)
└── document-be/   # Laravel backend
```

Frontend and backend are independently deployable services and communicate only through versioned REST APIs.

---

## 3. Tech Stack

### Frontends
- **Tenant** (`document-fe`): Next.js App Router + TypeScript, TanStack Query, RHF + Zod
- **Platform** (`document-ad-fe`): Next.js App Router for system operators (org list, BFF; same Laravel API, separate session cookie; default dev port 3001)
- Shared: Tailwind CSS, Zod for schema validation, BFF pattern (no browser → Laravel for auth)

### Backend (`document-be`)
- Laravel 11/12 on PHP 8.3+
- MySQL 8 as system of record
- Redis for caching, queues, and rate limit counters
- Laravel Queue workers for async notifications/jobs
- S3 private bucket for file storage

---

## 4. Core Standards

- **API contracts first:** versioned endpoints under `/api/v1`.
- **Consistent response shape:** predictable `data`, `meta`, and `error` fields.
- **UUID external identifiers:** avoid exposing internal numeric IDs.
- **Soft deletes for business entities:** prefer recoverability and traceability.
- **Migrations only:** no manual production schema edits.
- **Strict validation:** backend validates all request payloads.
- **Audit first:** all state-changing operations write immutable audit entries.

---

## 5. Security Baseline

- OTP auth for external clients; role-based auth for internal users.
- Store sensitive tokens/OTP hashes securely; never plaintext.
- Enforce RBAC plus resource ownership checks.
- Keep S3 private and use presigned URLs.
- Apply rate limiting on auth, upload, and sensitive endpoints.
- Return safe error messages (no stack traces or secrets).

---

## 6. Performance Baseline

- Redis cache for read-heavy endpoints.
- Cache-aside pattern with clear invalidation rules.
- Prevent N+1 queries using eager loading and query optimization.
- Queue non-blocking tasks (notifications, scans, reminders).

---

## 7. Quality Gates

Before merge:
- Frontend lint/type checks pass
- Backend static checks/tests pass
- Unit/integration tests pass
- No high/critical security findings
- No hardcoded secrets

---

## 8. Required Environment Variables

Backend (`document-be`):
- `APP_ENV`, `APP_KEY`, `APP_URL`
- `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`
- `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`
- `QUEUE_CONNECTION=redis`, `CACHE_STORE=redis`
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET`
- OTP/rate limit vars (project-defined)

Frontend (`document-fe`):
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_APP_NAME`

---

## 9. Documentation Rules

- Keep architecture and rule docs in sync with actual code.
- Update relevant rule files whenever stack or structure decisions change.
- Prefer assistant-agnostic language so docs work in both Cursor and Claude contexts.
- Treat frontend/backend rulebooks as the implementation authority, with cross-cutting files as guardrails.
- Product scope and business requirements source of truth: `docs/product-requirements.md`.
