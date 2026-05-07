# document-ad-fe (SmartDocs Admin)

Next.js BFF and UI for **platform (system) operators**: cross-tenant organization list, same Laravel API as the broker app.

## Run

1. `next dev` works **without a `.env`**: the app uses safe development defaults for
   `BACKEND_URL` and `SESSION_SECRET` only when `NODE_ENV` is not `production`.

2. For **production** (`next build` / `next start`) set `BACKEND_URL` and
   `SESSION_SECRET` in the process environment or a `.env` file (e.g. copy
   `.env.example`). Dev defaults are **not** applied when `NODE_ENV=production`.

3. Optional: set `NEXT_PUBLIC_TENANT_APP_URL` to the SmartDocs broker app (e.g. `http://localhost:3000`) to show an “Open broker portal” link in the header.

4. Install and dev (default port **3001** to avoid clashing with `document-fe` on 3000):

   ```bash
   pnpm install
   pnpm dev
   ```

5. Sign in with a **system operator** user (`is_platform` + `system_operator` role, e.g. from `SEED_PLATFORM_EMAIL` in the backend demo seeder). Broker-only accounts are rejected with 403 on login.

## API used

- `POST /api/v1/auth/login`, `GET /api/v1/me`, `POST /api/v1/auth/logout`
- `GET /api/v1/platform/organizations` and `GET /api/v1/platform/organizations/{uuid}`

The session cookie is **not** shared with `document-fe` (`SESSION_COOKIE_NAME` defaults to `smartdocs_ad_session`).
