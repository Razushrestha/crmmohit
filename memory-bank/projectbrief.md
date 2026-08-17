# Project brief

**SmartDocs** is a B2B SaaS platform for secure mortgage/finance **document request** workflows: brokers and operations staff run document requests, applicants use a **portal** for uploads, and **platform operators** manage cross-tenant org visibility, audit, and support (separate from org `admin`).

## In scope (product)

- Internal apps for org staff (`document-fe`) and global platform staff (`document-ad-fe`).
- Laravel API (`document-be`) as the only backend; **versioned** REST, Sanctum, Spatie permissions.
- Audit trail for state changes; fail-closed multi-tenancy; UUIDs in public APIs.
- S3 for files; structured errors; tests with meaningful features.

## Out of scope (unless explicitly added)

- Auth bypass, secrets in code, silent failures.
- Business rules buried only in React or raw controllers (use actions/services/policies).
- Exposing internal numeric DB IDs in external APIs.

## Authority

- Master engineering rules: **`/CLAUDE.md`**
- Day-to-day standards: **`/docs/project-standards.md`**
- This Memory Bank: session-reset context; keep it accurate when features land.
