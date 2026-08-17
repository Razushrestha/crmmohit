import { describe, expect, it, vi } from "vitest";

import { OtpFlow } from "@/components/features/auth/otp-forms";
import { renderWithProviders, screen, waitFor } from "../../setup/test-utils";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("<OtpFlow />", () => {
  it("moves from request → verify when the code is sent", async () => {
    const { user } = renderWithProviders(<OtpFlow />);

    await user.type(screen.getByLabelText(/email/i), "applicant@example.com");
    await user.click(
      screen.getByRole("button", { name: /send verification code/i }),
    );

    expect(
      await screen.findByLabelText(/verification code/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/applicant@example.com/i)).toBeInTheDocument();
  });

  it("toggles the identifier label when switching to SMS", async () => {
    const { user } = renderWithProviders(<OtpFlow />);

    await user.click(screen.getByRole("radio", { name: /sms/i }));

    await waitFor(() =>
      expect(screen.getByLabelText(/mobile number/i)).toBeInTheDocument(),
    );
  });

  it("rejects codes that are too short", async () => {
    const { user } = renderWithProviders(<OtpFlow />);

    await user.type(screen.getByLabelText(/email/i), "applicant@example.com");
    await user.click(
      screen.getByRole("button", { name: /send verification code/i }),
    );

    const codeInput = await screen.findByLabelText(/verification code/i);
    await user.type(codeInput, "123");
    await user.click(
      screen.getByRole("button", { name: /verify and sign in/i }),
    );

    expect(
      await screen.findByText(/enter the 6-digit code/i),
    ).toBeInTheDocument();
  });
});
