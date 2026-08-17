# SmartDocs Portal - AI Engineering Rules

> **Enforcement level: strict**
> This file is the master rule set for both **Claude** and **Cursor** agents.
> If any assistant-specific behavior conflicts with this file, this file wins.

SmartDocs Portal is a production SaaS platform for secure document collection and follow-up across industries (finance, legal, migration, and more). Build decisions must prioritize correctness, security, auditability, and maintainability.

---

## Absolute Rules

1. **No secrets in code.** Credentials, API keys, and tokens must only come from environment variables or managed secret stores.
2. **No auth bypass.** Protected routes must always enforce authentication and authorization.
3. **No business logic in controllers or React components.** Keep orchestration in controllers, logic in services/actions.
4. **Validate all external input.** Frontend validation is UX; backend validation is the security boundary.
5. **Audit all state-changing actions.** Include actor, action, entity, timestamp, and context.
6. **Avoid N+1 queries.** Use eager loading, joins, and batching.
7. **Use UUIDs for public-facing IDs.** Do not expose internal numeric IDs in APIs.
8. **Fail fast on invalid config.** App startup should fail when required env vars are missing.
9. **No silent failures.** Return structured errors and log actionable details.
10. **Write tests with each feature.** No feature is done without adequate tests.

---

## Project Stack

| Area | Decision |
|---|---|
| Frontend (tenant) | `document-fe` - Next.js (App Router) + TypeScript |
| Frontend (platform admin) | `document-ad-fe` - Next.js (App Router) + TypeScript; system operators, separate from the broker app |
| Backend | `document-be` - Laravel (PHP 8.3+) |
| Cache / Queue | Redis |
| Database | MySQL 8 |
| File Storage | AWS S3 (private) |
| Hosting | Vercel (frontend) + Laravel hosting target |

---

## Agent Compatibility Rules (Claude + Cursor)

- Keep instructions tool-agnostic unless a tool is strictly required.
- Prefer repo-local conventions over assistant defaults.
- When uncertain, propose options and call out trade-offs.
- Do not invent framework APIs or hidden infrastructure.
- Keep outputs concise, implementation-oriented, and easy to review in PRs.

---

## Memory Bank (Cursor / session context)

- **Location:** `memory-bank/*.md` at repo root (`projectbrief`, `productContext`, `systemPatterns`, `techContext`, `activeContext`, `progress`)
- **Purpose:** on-disk state for agents when chat memory resets. Update after major features or when the user requests a memory-bank refresh.
- **Read order with this file:** `CLAUDE.md` → Memory Bank + `docs/architecture/*` as needed

## Architecture (reference)

| Topic | File |
|-------|------|
| Organization, users, RBAC, security (tenant, Sanctum, portal) | `docs/architecture/organization-rbac-and-security.md` |
| Platform (system operators, cross-tenant APIs, `X-Acting-Organization-Uuid`) | `docs/architecture/platform-rbac.md` |

## Rule Index

| Rule Set | File |
|---|---|
| Cross-Cutting Architecture | `docs/rules/01-architecture.md` |
| Cross-Cutting Design Patterns | `docs/rules/02-design-patterns.md` |
| Cross-Cutting Security & Audit | `docs/rules/03-security-audit.md` |
| Cross-Cutting Testing | `docs/rules/04-testing.md` |
| Frontend Architecture | `docs/rules/frontend/01-architecture.md` |
| Frontend Design Patterns | `docs/rules/frontend/02-design-patterns.md` |
| Frontend Security | `docs/rules/frontend/03-security.md` |
| Frontend Testing | `docs/rules/frontend/04-testing.md` |
| Backend Architecture | `docs/rules/backend/01-architecture.md` |
| Backend Design Patterns | `docs/rules/backend/02-design-patterns.md` |
| Backend Security & Audit | `docs/rules/backend/03-security-audit.md` |
| Backend Testing | `docs/rules/backend/04-testing.md` |
| Full Standards | `docs/project-standards.md` |
| Product Requirements | `docs/product-requirements.md` |
| Cursor Memory Bank (session context) | `memory-bank/*.md` |
