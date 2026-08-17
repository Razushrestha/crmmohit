import { beforeEach, describe, expect, it } from "vitest";

import { PortalPage } from "@/components/features/portal/portal-page";

import {
  PORTAL_REQUEST_ID,
  PORTAL_TOKEN,
  resetPortal,
  seedPortalRequest,
} from "../../setup/msw.portal-handlers";
import {
  renderWithProviders,
  screen,
  waitFor,
} from "../../setup/test-utils";

function withTokenInUrl() {
  window.history.replaceState(
    {},
    "",
    `/portal/${PORTAL_REQUEST_ID}?token=${PORTAL_TOKEN}`,
  );
}

function withoutToken() {
  window.history.replaceState({}, "", `/portal/${PORTAL_REQUEST_ID}`);
}

describe("<PortalPage />", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    resetPortal();
  });

  it("reads the token from the URL, strips it, and renders the checklist", async () => {
    withTokenInUrl();

    renderWithProviders(<PortalPage requestUuid={PORTAL_REQUEST_ID} />);

    await waitFor(() =>
      expect(screen.getByText(/What we need from you/i)).toBeInTheDocument(),
    );

    // Request heading personalises the greeting.
    expect(screen.getByText(/Hi Alice,/i)).toBeInTheDocument();

    // URL should have been cleaned of the token param.
    expect(window.location.search).not.toContain("token=");
  });

  it("surfaces the rejection reason to applicants", async () => {
    withTokenInUrl();

    renderWithProviders(<PortalPage requestUuid={PORTAL_REQUEST_ID} />);

    await waitFor(() =>
      expect(
        screen.getByText(/Image is blurry — please re-upload\./i),
      ).toBeInTheDocument(),
    );
  });

  it("shows an expired-link card when no token is present", async () => {
    withoutToken();

    renderWithProviders(<PortalPage requestUuid={PORTAL_REQUEST_ID} />);

    await waitFor(() =>
      expect(screen.getByText(/This link has expired/i)).toBeInTheDocument(),
    );
  });

  it("shows the completion state when the request is completed", async () => {
    withTokenInUrl();
    seedPortalRequest({
      id: PORTAL_REQUEST_ID,
      state: {
        value: "completed",
        label: "Completed",
        color: "emerald",
        is_terminal: true,
      },
      primary_applicant_name: "Alice Applicant",
      template_name: "First home buyer",
      due_at: null,
      sent_at: "2026-04-20T10:00:00.000Z",
      completed_at: "2026-04-25T12:00:00.000Z",
      portal: {
        unlocked: true,
        is_staff_preview: false,
        next_step: null,
        terms_url: "https://example.com/terms",
        privacy_url: "https://example.com/privacy",
        can_use_email: true,
        can_use_sms: true,
        masked_email: "al***@example.com",
        masked_phone: null,
      },
      documents: [],
      progress: { total: 0, submitted: 0, approved: 0, percent: 100 },
    });

    renderWithProviders(<PortalPage requestUuid={PORTAL_REQUEST_ID} />);

    await waitFor(() =>
      expect(
        screen.getByText(/All done — thank you!/i),
      ).toBeInTheDocument(),
    );
  });
});
