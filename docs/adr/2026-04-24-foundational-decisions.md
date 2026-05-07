# ADR 001 - Foundational Backend Decisions

Date: 2026-04-24  
Status: Accepted

## Context

Initial backend architecture decisions for SmartDocs Portal. Need to commit foundational choices before implementation begins to prevent drift.

## Decisions

### 1. Internal Authentication
- **Use Laravel Sanctum** for internal users (broker/admin/ops).
- Use short-lived personal access tokens with explicit abilities (scopes).
- Applicants get Sanctum tokens issued via OTP verification.
- Role/permission enforcement via `spatie/laravel-permission`.

Rationale: Sanctum is simpler and sufficient for our API + Next.js setup. Passport/OAuth2 is overkill for first-party apps.

### 2. External Authentication (Client Portal)
- OTP-based login, no passwords.
- OTP sent via SMS (Twilio) and/or Email.
- OTP stored hashed in Redis with strict TTL and max-attempt policy.
- Rate limiting on OTP request + verification.

### 3. Data Layer
- MySQL 8 (Aiven managed) as system of record.
- SSL required for MySQL connection.
- Redis for cache, queue, OTP state, rate limits.

### 4. Storage
- Cloudflare R2 (S3-compatible) private bucket.
- Access via presigned URLs only.
- Use `league/flysystem-aws-s3-v3` with R2 endpoint.

### 5. Messaging
- SMS: Twilio (`twilio/sdk`).
- Email: stubbed via `log` mailer now; swap provider later via Laravel Notifications abstraction. Do not hardcode provider SDKs.

### 6. Tenancy
- Multi-tenant from day one.
- Every tenant-scoped entity carries `organization_id`.
- Global scopes enforce data isolation at the model layer in addition to policies.

### 7. Broker Scope
- Brokers see org-wide requests.
- Each request still stores `assigned_broker_id` for assignment tracking, enabling a future tightening to "own-only" without schema change.

### 8. Deployment
- Backend: Laravel Forge (VPS).
- Frontend: Vercel (decided earlier).

### 9. Observability
- Phase 1: logs only (Laravel stack/single).
- Pre-production: integrate Sentry for errors.

### 10. API Contract
- All routes under `/api/v1`.
- Consistent response envelope: `{ data, meta, error }`.
- Pagination uses `meta.page`, `meta.limit`, `meta.total`.

## Consequences

- Provider-agnostic messaging design costs more upfront but enables swap.
- Sanctum + spatie permissions will be the dependency baseline.
- Multi-tenant schema discipline is mandatory (never omit `organization_id` on tenant-scoped tables).
- Aiven MySQL SSL requires explicit config in `config/database.php`.

---

## Batch 1 Completion — 2026-04-24

**Status:** Delivered.

### Shipped

- `organizations`, `users` (multi-tenant), `audit_logs`, `personal_access_tokens`, `permission_tables` migrations.
- Laravel Sanctum bearer-token auth for internal users; OTP scaffolding via Redis for applicants.
- Rate-limited auth endpoints: `POST /api/v1/auth/login`, `POST /api/v1/auth/otp/{request,verify}`, `GET /api/v1/me`, `POST /api/v1/auth/logout`.
- `AuditLogger` service records every auth event with actor, tenant, IP, and user-agent.
- CORS scoped to configured frontend origins via `FRONTEND_URLS`; `Retry-After` exposed on rate-limit responses.
- `spatie/laravel-permission` role matrix: `admin`, `broker`, `operations`, `primary_applicant`, `secondary_applicant`.
- Demo seeder provisions `smartdocs-demo` org with one user per internal role plus one applicant.
- Next.js 16 (App Router) BFF: Sanctum token never touches the browser — stored in signed, `httpOnly`, `Secure`, `SameSite=Lax` session cookie.
- Shadcn/ui dashboard shell with role-gated sidebar, persistent collapse state (`sidebar_state` cookie), dark-mode toggle, and tooltip provider.
- Test suite: 25 FE tests (Vitest + RTL + MSW) and BE feature tests for login/OTP/logout green against live MySQL.

### Intentionally carried into Batch 2

- Request lifecycle state machine (`spatie/laravel-model-states`).
- Document and DocumentFile domain.
- Presigned R2 upload URLs (driver ready; awaiting credentials).
- Rename Next `middleware.ts` → `proxy.ts` per Next 16 convention (non-blocking advisory).

### Bugs fixed during integration

- `ValidationException` now nests errors under `details.errors` (contract parity with FE Zod schemas).
- `ThrottleRequestsException` returns our standard envelope with `code: 'rate_limited'` + `details.retry_after_seconds`.
- `RouteNotFoundException` from `Authenticate::redirectTo` suppressed via `redirectGuestsTo(static fn () => null)` so API guests get a clean 401.
- `PDO::MYSQL_ATTR_*` deprecations on PHP 8.5 abstracted behind `App\Support\Database\MysqlPdoOptions`.
- `OtpRequestAck` Zod schema aligned to backend shape (`{ sent, expires_in_seconds }`).
- `react-hooks/set-state-in-effect` in the theme toggle eliminated via `useSyncExternalStore` (React 19 canonical client-hydration pattern).

### Rules-compliance self-audit

Checked against `docs/rules/**/*.md`:

- **Architecture** — Layered split (Domain → Application actions → HTTP controllers) honoured; BFF pattern isolates secrets from the browser.
- **Design patterns** — Repository-lite via Eloquent scopes; explicit Action classes for `Login`, `Logout`, `RequestOtp`, `VerifyOtp`; Decorator-style audit via `AuditLogger` service.
- **Security** — OWASP-aligned: Sanctum short-lived tokens, OTP hashed in Redis with TTL, rate limiters on OTP + login, CORS scoped to FE origins, CSRF not required (bearer API), httpOnly/Secure/SameSite cookies in FE BFF.
- **Testing** — Pyramid respected: unit > integration > E2E; MSW handles FE boundary, feature tests hit the DB for BE.

---

## Batch 2 — Templates, Requests, Uploads (complete)

### Scope

- Templates module: CRUD, archive, drag-drop document ordering, reusable doc catalogue.
- Requests module: lifecycle state machine (`draft → sent → viewed → in_progress → awaiting_review → completed/rejected/expired/archived`), create wizard (template or manual), detail view with per-document review, comments/activity feed.
- Uploads: presigned-PUT flow to Cloudflare R2 with live progress + versioning (`DocumentFile` rows per upload).

### Key decisions

- **State machine** — `spatie/laravel-model-states` for the `DocumentRequest` lifecycle. Each state class owns its `allowedTransitions()` + effects (timestamps, audit log). Guarded transitions raise a typed `TransitionNotAllowed` mapped to a 422 response. Frontend mirrors the catalogue in `src/lib/requests/state.ts` for UX only — the backend remains the source of truth.
- **Document review** — Separate `DocumentStatus` enum (`requested|submitted|approved|rejected|not_applicable`) lives on the document, independent of the request state. Review actions (approve/reject/request_replacement) record reasons in the audit trail; rejecting reopens the slot for a new upload.
- **Presigned uploads** — BFF → Laravel → R2: `POST /api/v1/documents/{uuid}/upload-url` returns a URL + headers + `storage_path`, the browser does the `PUT` directly to R2, then `POST /api/v1/documents/{uuid}/files` finalises a new `DocumentFile` (version bumped, marked active). Client-side MIME + size checks are UX fast-path only; backend re-validates.
- **Authorization** — Dedicated Policy per resource (`Template`, `DocumentRequest`, `Document`, `Comment`). Admin owns creation of templates + requests; broker creates requests + uploads; applicant user (future batch) can only touch their own request. All policies enforce `organization_id` tenant scoping.
- **Editor UX** — Drag-and-drop document ordering with `@dnd-kit` (`restrictToVerticalAxis`, keyboard sensor for a11y). The editor lives at `/templates/{id}/edit`, separate from `/templates/{id}` read-only view so applicants-/brokers-only roles never see the editor surface.
- **Wizard UX** — Single RHF instance spans all four wizard steps (`template → applicant → documents → review`); per-step field triggers keep the "Continue" CTA enforcing validation without splitting state.
- **Schema validation** — Zod schemas in `src/lib/api/schemas/{templates,requests}.ts` mirror backend API resources 1:1. `.default()` was intentionally dropped from form schemas because zod's input/output types diverge there, which breaks `zodResolver`'s inference. Defaults now live in form `defaultValues`.

### Bugs fixed during integration

- `DocumentRequest::documents()` / `::comments()` relations were using Eloquent's inferred `document_request_id`; fixed by explicitly passing `request_id`.
- `PresignedUrlResult` was a nested class which broke PSR-4 autoload in tests → extracted to `app/Services/Storage/PresignedUrlResult.php`.
- Date type mismatch (Carbon vs CarbonImmutable) in `PresignedUrlResult` → broadened to `DateTimeInterface`.
- `StoreRequestRequest` had an inverted `prohibited_unless` rule that accepted empty documents for manual requests → rewrote to `required_without:template_uuid|array|min:1`.

### Tests

- **Backend**: 35 feature tests green (policy matrix × state transitions × upload pre/post conditions).
- **Frontend**: 51 unit tests green (schemas, state catalogue, state-badge component, auth flows) + Playwright smoke covering Templates list, editor shell, Requests list, wizard shell.

### Deliberately deferred to Batch 3+

- Applicant-facing signed magic-link portal (public upload surface without login).
- Email + SMS dispatch (Twilio integration).
- Virus scanning pipeline (currently marked `pending` in `virus_scan_status`).
- Bulk operations on the requests list (multi-select, batch state transitions).
- Activity feed filters / @mentions in comments.

---

## Batch 3 — Applicant Portal & Email Lifecycle (complete)

### Scope

- Applicant-facing public portal: magic-link entry, no login, self-contained layout, per-document upload via the same presigned-PUT flow the broker app uses.
- Transactional email lifecycle: invitation on `draft → sent`, reminder cadence driven by `template.reminder_schedule`, rejection notice on broker review.
- Implicit state progression driven by applicant behaviour (`sent → viewed` on first portal hit, `viewed → in_progress → awaiting_review` as uploads land).

### Key decisions

- **Portal authentication (custom stateless HMAC)** — Portal access is deliberately *not* a Sanctum token. We mint a per-request HMAC token (`App\Services\Portal\PortalTokenService`) signed with `APP_KEY`, bound to `DocumentRequest.uuid` + an absolute expiry. There is no DB row to revoke; resending a link simply re-emits a freshly signed token. Rationale: applicants are not users, the token has to live in a URL, and we need zero-cost invalidation on broker resend.
- **Transport** — The token travels in three places, in priority order: `Authorization: Portal <token>` (BFF → API), `X-Portal-Token` header (browser → BFF), `?token=<token>` query (first hit from email only). The client copies the URL token into `sessionStorage` and strips it from `window.location` so it never leaks into browser history, Referer headers, or analytics.
- **Nullable actors** — `App\Actions\Documents\IssueUploadUrl` / `RegisterUploadedFile` take a *nullable* `User $actor`. Applicants have no user row, so `ActorType::Applicant` was added to the audit log enum; the document's `uploaded_by_id` is also nullable. Same core action, two entry points — no duplicated R2 pre-sign logic.
- **Scoped route model binding** — The portal routes use `scopeBindings()` so `{document}` must be a child of `{request}`. An applicant who forges the document UUID of another request gets a 404, not a 403, because we never confirm the resource's existence across a tenancy boundary.
- **Separate BFF surface** — `/api/portal/requests/**` in the Next.js app routes are completely isolated from the session-bound BFF routes: different auth wrapper (`withPortalToken` instead of `withAuth`), different Laravel token scheme, and a separate server-side client (`portal.api.ts`) so a portal bundle cannot accidentally import broker endpoints.
- **State machine additions** — Transitions `Sent → Viewed`, `Viewed → InProgress`, and `InProgress → AwaitingReview` are now triggered implicitly from the portal. `PortalRequestController@show` bumps to `Viewed` on the first hit; `PortalUploadController@finalise` steps through `Viewed → InProgress` on the first upload and then `InProgress → AwaitingReview` once all *required* documents are submitted.
- **Email orchestration** — Events (`RequestSent`, `DocumentRejected`) are dispatched via `DB::afterCommit`, consumed by `ShouldQueue` listeners that send Markdown-based Mailables. Because the listeners queue, tests must use `Mail::assertQueued` (not `assertSent`) — caught during integration.
- **Reminder cadence** — `DispatchPortalReminders` is a daily scheduled job that reads `template.reminder_schedule` (or falls back to `config('portal.default_reminders')`) and sends at most one reminder per rule per request. Idempotence is enforced by appending the rule key to a new `requests.reminders_sent` JSON column — the job can safely run multiple times per day.
- **Applicant-safe payloads** — Two dedicated API resources (`PortalRequestResource`, `PortalDocumentResource`) strip internal notes, broker assignments, secondary-applicant contact details, and the full audit trail from the portal payload.
- **Client-only portal shell** — The `(portal)` route group has its own layout with no sidebar / topbar / auth checks. The `PortalPage` component renders a three-state machine (`loading | missing | ready`) using `useSyncExternalStore` so there's no `setState`-in-effect, no hydration mismatch, and no flash of "expired-link" on the very first email hit.

### Bugs fixed during integration

- `EnsurePortalAccess::handle` compared `$documentRequest->state->value === 'archived'`, but `spatie/laravel-model-states` states are objects without a `->value` property → switched to `(string) $state`.
- Laravel's `ControllerDispatcher` injected the raw `{request}` UUID string into `$document` when the `FormRequest` parameter was named `$request` (positional collision). Fixed by renaming the form-request parameter to `$form` and explicitly adding `DocumentRequest $request, Document $document` to controller signatures so scoped route-model binding resolves both.
- `PortalUploadTest` initially asserted `Sent → InProgress` directly, but the state machine only allows `Sent → Viewed → InProgress`. `advanceState` now steps through `Viewed` first via a `tryTransition` helper.
- Test for a foreign document returned `404` (scoped binding) rather than the originally-asserted `403` — assertion corrected; scoped binding is the more secure behaviour.
- `react-hooks/set-state-in-effect` fired on the `usePortalToken` hook's initial hydration toggle → rewritten to use two `useSyncExternalStore` calls (mount detection + sessionStorage subscription) instead of `useState + useEffect`.

### Tests

- **Backend**: 52 feature + unit tests total (17 new in Batch 3) covering the HMAC token service, portal access middleware, upload happy-path, scoped binding rejection, invitation/reminder/rejection mailable queuing, and the reminder scheduler.
- **Frontend**: 63 unit tests total (12 new in Batch 3) covering the portal schemas, the `PortalPage` state machine (URL-token hydration, rejection-reason surfacing, expired-link fallback, completion screen), and MSW-backed portal BFF handlers. Playwright smoke asserts the unauthenticated portal shell renders without the broker chrome.

### Intentionally carried into Batch 4+

- Virus scanning pipeline (still `virus_scan_status = pending`).
- Twilio SMS notifications (email-only for now).
- Bulk operations on the requests list.
- @mentions + activity feed filters.
- A "completion celebration" flow that auto-notifies the broker and closes the request on final approval (today this is a manual broker transition).

---

## Batch 4 — Quality, Comms, and Ops (complete)

### Scope

- **Virus scan pipeline (async)**: `RegisterUploadedFile` now dispatches `ScanDocumentFile` `afterCommit`. The `App\Contracts\VirusScan\VirusScanner` binding resolves to a **no-op** driver by default (`VIRUS_SCAN_DRIVER=no-op` or unset) for dev/tests, and to **ClamAV CLI** when `VIRUS_SCAN_DRIVER=cli` and `clamscan` is on the worker (`VIRUS_SCAN_CLAMSCAN_PATH` optional). Results update `virus_scan_status`, `virus_scan_result`, and `scanned_at` on the `DocumentFile` row.
- **Auto-close on last approval**: When a broker approves a document, if the request is in `awaiting_review` and **every required** child `Document` is `approved`, `ReviewDocument` calls `TransitionRequestState` to `completed` in the same database transaction. `MarkCompleted` then dispatches `RequestCompleted` `afterCommit`; `SendRequestCompletedMail` (queued listener) emails the **assigned broker** (falling back to the creator) with a CTA to the request in the broker UI.
- **Optional portal SMS**: If `PORTAL_SMS_ON_REQUEST_SENT=true` and the applicant has `primary_applicant_phone`, `SendRequestInvitationSms` (queued) sends a short Twilio SMS with the same magic link (re-uses `smartdocs.twilio.*` config). If Twilio is not configured, the listener logs and exits.
- **Bulk state transitions**: `POST /api/v1/requests/bulk-transition` with `{ uuids: uuid[], target, reason? }` (max 100) runs the same `TransitionRequestState` as single transitions, per-UUID, with org scoping and `DocumentRequestPolicy@transition` on each. Response shape: `{ succeeded: uuid[], failed: { uuid, code, message }[] }` so partial success is visible.
- **@mentions in comments**: `CommentMentionParser` finds `@<uuid>` and `@email` tokens in free text, resolves users in the same organization, and stores an array in `comment.meta.mentions` (`id`, `name`, `email`). The activity UI shows a “Notified: …” line for mentioned teammates.
- **Activity filter**: `GET /api/v1/requests/{id}/comments?kind=comment|system` (omit or `all` = everything). The request detail view adds tabs: All · Team notes · System.

### Key decisions

- **Virus driver selection** — `config/virus.php` with `no-op` vs `cli`. Production workers run ClamAV on a sidecar/VM; local dev stays no-op. No S3 event bridge in v1: the app triggers on upload.
- **Completion is automatic only from review** — We only auto-`completed` from `awaiting_review` (not from `in_progress`) so the state graph stays valid without hidden multi-hops.
- **Bulk is honest** — We never “best effort” silently: each UUID is reported as success or failed with a reason.
- **Mentions are org-scoped** — A broker cannot @mention a user in another tenant; unknown tokens are ignored.
- **SMS opt-in** — Default off so staging/prod can enable Twilio per environment without double-spend in dev.

### Tests

- **Backend**: 54 feature/unit tests, including `DocumentReviewTest` for last-document completion, `BulkTransitionTest` for dual archive, and existing upload flow coverage with the bound `VirusScanner`.
- **Frontend**: Vitest schema coverage for `bulkTransitionInputSchema`, plus existing portal and request UI tests; requests list gains bulk checkboxes and archive for brokers/admins.

### Intentionally carried into Batch 5+

- Full S3/Lambda or third-party API virus scanning; infected-file quarantine workflow and broker alerts.
- Deep mention UX (in-app notification centre, @role broadcast).
- Bulk actions beyond a single `target` (batch assign broker, export CSV).

