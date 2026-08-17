# SmartDocs Portal — Frontend (`document-fe`)

Next.js 16 (App Router) + React 19 + TypeScript. This package is the **presentation layer**
for the SmartDocs Portal. All business rules live in the Laravel backend (`document-be`);
this app proxies every authenticated call through a small BFF layer so that Sanctum
bearer tokens never touch the browser.

## Stack

| Concern           | Tool                                              |
| ----------------- | ------------------------------------------------- |
| Framework         | Next.js 16 (App Router, RSC)                      |
| Language          | TypeScript (strict + `noUncheckedIndexedAccess`)  |
| Styling           | Tailwind CSS v4 + shadcn/ui (Radix primitives)    |
| Data fetching     | TanStack Query v5                                 |
| Forms             | React Hook Form + Zod (`@hookform/resolvers/zod`) |
| UI state          | Zustand (minimal)                                 |
| Env validation    | `@t3-oss/env-nextjs`                              |
| Notifications     | Sonner                                            |
| Icons             | Lucide                                            |
| Dark mode         | `next-themes`                                     |
| Unit + components | Vitest + Testing Library + MSW                    |
| End-to-end        | Playwright                                        |
| Lint / Format     | ESLint (flat config) + Prettier + Tailwind plugin |
| Git hooks         | Husky + lint-staged + commitlint (conventional)   |

## Architecture snapshot

```
Browser  ──► Next.js Route Handler (/api/*)  ──► Laravel API (Sanctum Bearer)
         ◄──────── httpOnly cookie ────────◄──────── 200 envelope ────────
```

- `src/app/api/auth/**/route.ts` — **BFF** entry points. They receive JSON from the
  browser, validate with Zod, forward to Laravel with `Authorization: Bearer <token>`,
  and respond in the standard `{ data, meta, error }` envelope.
- `src/lib/auth/session.ts` — signs & verifies the `smartdocs_session` httpOnly cookie
  using HMAC-SHA256 (`SESSION_SECRET`). The cookie stores the Sanctum token plus a
  minimal user projection; the browser never sees the raw token.
- `src/lib/api/client.ts` — server-only fetch wrapper that understands the envelope,
  rejects malformed responses, and converts failures into `ApiError`.
- `src/lib/api/http.ts` — client-only fetch wrapper that always targets `/api/*`.
- `src/middleware.ts` — minimal cookie-presence check that redirects unauthenticated
  users from `/dashboard/*` to `/login` and vice versa.
- `src/components/features/auth/*` — feature components (LoginForm, OTP flow,
  LogoutButton) wired to `src/hooks/use-auth.ts` TanStack Query mutations.

See `docs/rules/frontend/*` at the workspace root for the enforcement-level rules
(architecture, design patterns, security, testing).

## Prerequisites

- Node.js **20.18+** (`.nvmrc` pins 22)
- pnpm **10+** (`corepack prepare pnpm@10.33.2 --activate` or `brew install pnpm`)
- The Laravel API running locally at `http://127.0.0.1:8000`
  (see `document-be/README.md`)

## First-time setup

```bash
pnpm install
cp .env.example .env.local
# generate a real session secret:
openssl rand -hex 32 | pbcopy   # paste into SESSION_SECRET in .env.local
```

Make sure `BACKEND_URL` in `.env.local` matches your running Laravel instance.

## Run

```bash
pnpm dev              # http://127.0.0.1:3000
pnpm build && pnpm start
```

## Test

```bash
pnpm typecheck        # tsc --noEmit
pnpm lint             # ESLint flat config
pnpm format:check     # Prettier dry-run
pnpm test             # Vitest (unit + components, MSW-mocked)
pnpm test:watch       # watch mode
pnpm test:e2e         # Playwright — requires Laravel running + seeded DB
```

### Playwright setup

The first time you run E2E tests, install browser binaries:

```bash
pnpm exec playwright install --with-deps
```

E2E tests hit a real Laravel instance. Seed the DB first and expose the broker
credentials through env vars if they differ from the defaults:

```bash
SMARTDOCS_E2E_EMAIL=broker@acme.test \
SMARTDOCS_E2E_PASSWORD=password \
pnpm test:e2e
```

## Project layout

```
src/
├── app/
│   ├── (auth)/            # login + OTP pages (unauthenticated)
│   ├── (app)/dashboard/   # authenticated shell (Batch 2 expands here)
│   ├── api/auth/          # BFF route handlers
│   ├── layout.tsx
│   └── page.tsx           # root redirect (cookie-aware)
├── components/
│   ├── features/auth/     # LoginForm, OtpFlow, LogoutButton
│   ├── providers/         # QueryProvider, ThemeProvider, AppProviders
│   └── ui/                # shadcn primitives
├── hooks/
│   └── use-auth.ts        # TanStack Query mutation hooks
├── lib/
│   ├── api/               # envelope, http client, server client, schemas
│   ├── auth/session.ts    # signed httpOnly cookie helpers
│   ├── env.ts             # validated env via @t3-oss/env-nextjs
│   └── utils.ts           # `cn()` helper
├── stores/session-store.ts
└── middleware.ts
tests/
├── unit/                  # Vitest + RTL
├── e2e/                   # Playwright
└── setup/                 # msw handlers + RTL helpers
```

## Contract with the backend

All responses — from `/api/*` in Next and from Laravel — share this envelope:

```ts
{
  data: T | null,
  meta: unknown | null,
  error: {
    code: string,
    message: string,
    details?: unknown
  } | null
}
```

- `ApiError.isValidation` unwraps `error.details.errors` into `{ field: [messages] }`.
  `applyApiValidation` projects these onto the matching RHF field with `setError`.
- `ApiError.isAuth` / `isForbidden` / `isRateLimited` are used by the query client
  and toast layer for consistent UX.

## Batch 1 scope (this batch)

- Internal user login with email + password (Sanctum bearer over BFF cookie)
- External user OTP flow (email **or** SMS → 6-digit code → session)
- Authenticated `/dashboard` shell showing the signed-in user and org
- Logout revokes the Sanctum token and clears the cookie
- Full envelope / error handling plumbed end-to-end
- Unit + component tests (MSW-mocked) and Playwright happy-path

## Batch 2 (next)

- Request lifecycle dashboard (brokers)
- Client portal document list + upload
- Notifications tab (SMS + email history per request)
