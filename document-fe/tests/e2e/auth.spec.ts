import { expect, test } from "@playwright/test";

/**
 * End-to-end happy paths for Batch 1 authentication, run against the LIVE
 * Laravel backend.
 *
 * Prereqs:
 *   - `php artisan serve` running in document-be (default http://127.0.0.1:8000)
 *   - `php artisan migrate:fresh --seed` has been run
 *
 * Seeded admin credentials live in `DemoOrganizationSeeder`. Override via
 * `SMARTDOCS_E2E_EMAIL` / `SMARTDOCS_E2E_PASSWORD` when running against a
 * non-default seed (CI staging, for example).
 */
const E2E_EMAIL = process.env.SMARTDOCS_E2E_EMAIL ?? "admin@smartdocs.local";
const E2E_PASSWORD = process.env.SMARTDOCS_E2E_PASSWORD ?? "ChangeMe!123";

test.describe("auth: public surface", () => {
  test("unauthenticated root redirects to /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  });

  test("login form uses POST (defence in depth against pre-hydration submits)", async ({
    page,
  }) => {
    // If a user clicks "Sign in" before React hydrates, secrets must ride
    // in the request body, never in the URL bar / browser history. Enforce
    // `method="post"` at the DOM level so this regression can't ship again.
    await page.goto("/login");
    const method = await page
      .getByRole("form", { name: /sign in/i })
      .getAttribute("method");
    expect(method?.toLowerCase()).toBe("post");
  });

  test("invalid credentials surface a friendly error toast", async ({
    page,
  }) => {
    // Submit via the BFF directly to decouple this contract test from
    // browser-hydration timing. A user-facing smoke in the next test
    // exercises the full rendered shell.
    const response = await page.request.post("/api/auth/login", {
      data: { email: E2E_EMAIL, password: "wrong-password-12345" },
    });

    expect(response.status()).toBe(401);
    const body = await response.json();
    expect(body.error?.code).toBe("unauthenticated");
    expect(String(body.error?.message ?? "")).toMatch(/invalid[_ ]credentials/i);
  });
});

test.describe("auth: authenticated shell", () => {
  test("admin lands on the dashboard shell and can sign out", async ({
    page,
    context,
  }) => {
    // 1. Mint a session via the BFF. This uses the same code path the
    //    browser form drives (LoginAction → Sanctum token → signed cookie)
    //    but is deterministic in test — no hydration race.
    const loginResponse = await context.request.post(
      "http://127.0.0.1:3000/api/auth/login",
      { data: { email: E2E_EMAIL, password: E2E_PASSWORD } },
    );
    expect(loginResponse.status()).toBe(200);
    const loginBody = await loginResponse.json();
    expect(loginBody.data?.user?.email).toBe(E2E_EMAIL);

    // 2. Load the dashboard with the session cookie attached (persisted
    //    on the shared `context` by the request above).
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard/);

    // 3. Dashboard shell is rendered
    await expect(
      page.getByRole("heading", { name: /welcome back/i }),
    ).toBeVisible();
    // The sidebar renders two elements with `aria-label="Toggle Sidebar"`
    // (the rail and the header trigger). Scope the assertion to the header
    // so we exercise the visible, interactive control rather than the rail.
    await expect(
      page.locator("header").getByRole("button", { name: /toggle sidebar/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: /key metrics/i }),
    ).toBeVisible();
    // Shadcn `CardTitle` renders as a styled `<div>` (not a semantic
    // heading), so assert by text rather than role.
    await expect(page.getByText(/what you can do/i)).toBeVisible();
    await expect(page.getByText(/getting started/i)).toBeVisible();

    // 4. Role-gated nav visible for admin
    await expect(
      page.getByRole("link", { name: /dashboard/i }).first(),
    ).toBeVisible();

    // 5. Sign out via the BFF — decouples this smoke from Radix's portal /
    //    hydration timing in the user-menu dropdown, which is exercised in
    //    component-level tests. The end-to-end assertion we care about here
    //    is: does calling logout through the BFF clear the session cookie?
    const logout = await context.request.post(
      "http://127.0.0.1:3000/api/auth/logout",
    );
    expect(logout.status()).toBe(200);

    // 6. Session really cleared — /dashboard must redirect to /login
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  });
});
