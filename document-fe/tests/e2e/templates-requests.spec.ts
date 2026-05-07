import { expect, test } from "@playwright/test";

/**
 * Batch 2 smoke — exercises the Templates list + Requests list shells
 * against the LIVE Laravel backend.
 *
 * Assumes the same seeded admin used by `auth.spec.ts` and that
 * `php artisan migrate:fresh --seed` has been run recently so at least
 * one demo template + request exists.
 */
const E2E_EMAIL = process.env.SMARTDOCS_E2E_EMAIL ?? "admin@smartdocs.local";
const E2E_PASSWORD = process.env.SMARTDOCS_E2E_PASSWORD ?? "ChangeMe!123";

async function login(context: import("@playwright/test").BrowserContext) {
  const response = await context.request.post(
    "http://127.0.0.1:3000/api/auth/login",
    { data: { email: E2E_EMAIL, password: E2E_PASSWORD } },
  );
  expect(response.status()).toBe(200);
}

test.describe("templates", () => {
  test("admin can open the Templates list and see the New CTA", async ({
    context,
    page,
  }) => {
    await login(context);

    await page.goto("/templates");
    await expect(page).toHaveURL(/\/templates$/);
    await expect(
      page.getByRole("heading", { name: /templates/i }),
    ).toBeVisible();

    // Role-gated CTA
    await expect(
      page.getByRole("link", { name: /new template/i }),
    ).toBeVisible();

    // Search input is wired up
    await expect(page.getByPlaceholder(/search templates/i)).toBeVisible();
  });

  test("navigating to /templates/new shows the editor shell", async ({
    context,
    page,
  }) => {
    await login(context);

    await page.goto("/templates/new");
    await expect(page).toHaveURL(/\/templates\/new$/);
    await expect(
      page.getByRole("heading", { name: /new template/i }),
    ).toBeVisible();
    await expect(page.getByLabel(/template name/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /add document/i }),
    ).toBeVisible();
  });
});

test.describe("requests", () => {
  test("admin can open the Requests list and see state filter", async ({
    context,
    page,
  }) => {
    await login(context);

    await page.goto("/requests");
    await expect(page).toHaveURL(/\/requests$/);
    await expect(
      page.getByRole("heading", { name: /requests/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: /filter by state/i }),
    ).toBeVisible();
  });

  test("create wizard renders a multi-step shell", async ({ context, page }) => {
    await login(context);

    await page.goto("/requests/new");
    await expect(page).toHaveURL(/\/requests\/new$/);
    await expect(
      page.getByRole("heading", { name: /new request/i }),
    ).toBeVisible();
    // Progress tracker shows all four step titles
    for (const title of ["Template", "Applicant", "Documents", "Review"]) {
      await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
    }
  });
});
