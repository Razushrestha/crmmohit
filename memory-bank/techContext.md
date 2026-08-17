# Tech context

## Runtimes and tooling

- **Node**: 20+ (see each `package.json` `engines`).
- **Package manager**: `pnpm` (lockfiles in apps).
- **PHP**: 8.3+ for `document-be`.

## Frontends

| App | Port (dev) | Stack highlights |
|-----|------------|------------------|
| `document-fe` | 3000 | Next.js App Router, TanStack Query, RHF+Zod, shadcn UI |
| `document-ad-fe` | 3001 | Same family; t3 env; signed session; `AppProviders` (theme, React Query) |

**Env**: `document-ad-fe` needs `BACKEND_URL`, `SESSION_SECRET`, `NEXT_PUBLIC_APP_NAME`, optional `NEXT_PUBLIC_TENANT_APP_URL` for broker links. Production `next build` needs server env (see `src/lib/env.ts`).

## Backend

- **Laravel**, Sanctum, Spatie `permission` (guard `sanctum`), MySQL, Redis, S3.
- **ID in JSON**: public UUIDs from models.

## Constraints

- No secrets in source.
- **CLAUDE.md** is the top rule set; Memory Bank is for session continuity.

## Commands (from app roots)

```bash
cd document-be && php artisan test
cd document-ad-fe && pnpm dev
cd document-fe && pnpm dev
```
