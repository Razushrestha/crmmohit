import { expect, test } from "@playwright/test";

/**
 * Batch 3 smoke — exercises the applicant portal shell (no login).
 *
 * The portal backend enforces a signed HMAC token, so the happy-path
 * flow that goes all the way to an upload is covered by backend feature
 * tests + frontend unit tests (which can forge a valid token via MSW).
 *
 * Here we keep the surface-level contract checks:
 *   - Hitting the portal URL without a token renders the expired-link
 *     card rather than exploding, redirecting, or leaking the broker
 *     chrome (sidebar / topbar).
 *   - The public layout renders the product mark and an encryption
 *     reassurance, so applicants land on a recognisable page.
 */

const UUID = "11111111-1111-4111-8111-111111111111";

test.describe("applicant portal", () => {
  test("shows the expired-link card when no token is supplied", async ({
    page,
  }) => {
    await page.goto(`/portal/${UUID}`);

    await expect(page.getByText(/This link has expired/i)).toBeVisible();
    await expect(page.getByText(/reply to the original email/i)).toBeVisible();

    // Portal layout must NOT render the broker app chrome.
    await expect(page.getByRole("navigation", { name: /main/i })).toHaveCount(0);
  });

  test("portal layout is unauthenticated and self-contained", async ({
    page,
  }) => {
    await page.goto(`/portal/${UUID}`);

    // Product mark is present in the portal header.
    await expect(page.getByText(/SmartDocs/i).first()).toBeVisible();
    // Footer reminds applicants where to get help.
    await expect(
      page.getByText(/Reply to the email that brought you here/i),
    ).toBeVisible();
  });
});
