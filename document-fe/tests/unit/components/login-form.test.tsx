import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";

import { LoginForm } from "@/components/features/auth/login-form";
import { server } from "../../setup/msw.server";
import { renderWithProviders, screen, waitFor } from "../../setup/test-utils";

const pushReplace = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: pushReplace,
    refresh,
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("<LoginForm />", () => {
  it("shows validation errors for empty submit", async () => {
    const { user } = renderWithProviders(<LoginForm />);

    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText(/email is required/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/password must be at least/i),
    ).toBeInTheDocument();
  });

  it("redirects on successful login", async () => {
    const { user } = renderWithProviders(<LoginForm />);

    await user.type(screen.getByLabelText(/work email/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => expect(pushReplace).toHaveBeenCalledWith("/dashboard"));
    expect(refresh).toHaveBeenCalled();
  });

  it("surfaces backend validation errors onto the correct field", async () => {
    server.use(
      http.post("/api/auth/login", () =>
        HttpResponse.json(
          {
            data: null,
            meta: null,
            error: {
              code: "validation_failed",
              message: "Validation failed",
              details: {
                errors: { email: ["No such account."] },
              },
            },
          },
          { status: 422 },
        ),
      ),
    );

    const { user } = renderWithProviders(<LoginForm />);

    await user.type(screen.getByLabelText(/work email/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("No such account.")).toBeInTheDocument();
  });

  it("shows a friendly toast on invalid credentials", async () => {
    const sonner = await import("sonner");
    const { user } = renderWithProviders(<LoginForm />);

    await user.type(screen.getByLabelText(/work email/i), "bad@example.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() =>
      expect(sonner.toast.error).toHaveBeenCalledWith(
        "The provided credentials are incorrect.",
      ),
    );
  });
});
