import { http, HttpResponse } from "msw";

import type { AuthUser } from "@/lib/api/schemas/auth";

const mockUser: AuthUser = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Alice Broker",
  email: "alice@example.com",
  phone: null,
  user_type: "broker",
  roles: ["broker"],
  permissions: [
    "users.view",
    "requests.view",
    "requests.create",
    "requests.update",
    "requests.review",
    "documents.view",
    "documents.review",
    "audit.view",
  ],
  organization: {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Acme Mortgage",
    slug: "acme-mortgage",
    timezone: "Australia/Sydney",
    business_type: "mortgage_finance",
    business_category_uuid: "10000000-0000-4000-8000-000000000099",
  },
  email_verified_at: null,
  phone_verified_at: null,
  last_login_at: null,
  is_platform: false,
};

export const authHandlers = [
  http.post("/api/auth/login", async ({ request }) => {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    if (body?.email === "bad@example.com") {
      return HttpResponse.json(
        {
          data: null,
          meta: null,
          error: {
            code: "invalid_credentials",
            message: "The provided credentials are incorrect.",
            details: null,
          },
        },
        { status: 401 },
      );
    }

    if (body?.password === "short") {
      return HttpResponse.json(
        {
          data: null,
          meta: null,
          error: {
            code: "validation_failed",
            message: "Validation failed.",
            details: {
              errors: { password: ["Password is too short"] },
            },
          },
        },
        { status: 422 },
      );
    }

    return HttpResponse.json({
      data: { user: mockUser },
      meta: null,
      error: null,
    });
  }),

  http.post("/api/auth/otp/request", async () => {
    return HttpResponse.json({
      data: {
        sent: true,
        expires_in_seconds: 600,
      },
      meta: null,
      error: null,
    });
  }),

  http.post("/api/auth/otp/verify", async ({ request }) => {
    const body = (await request.json()) as { code?: string };
    if (body?.code === "000000") {
      return HttpResponse.json(
        {
          data: null,
          meta: null,
          error: {
            code: "invalid_otp",
            message: "The verification code is incorrect or has expired.",
            details: null,
          },
        },
        { status: 401 },
      );
    }
    return HttpResponse.json({
      data: { user: mockUser },
      meta: null,
      error: null,
    });
  }),

  http.post("/api/auth/logout", () =>
    HttpResponse.json({
      data: { logged_out: true },
      meta: null,
      error: null,
    }),
  ),

  http.get("/api/auth/me", () =>
    HttpResponse.json({
      data: { user: mockUser },
      meta: null,
      error: null,
    }),
  ),

  http.patch("/api/auth/me", async ({ request }) => {
    const body = (await request.json()) as { name?: string; phone?: string | null };
    return HttpResponse.json({
      data: {
        user: {
          ...mockUser,
          name: body.name ?? mockUser.name,
          phone: body.phone ?? mockUser.phone,
        },
      },
      meta: null,
      error: null,
    });
  }),

  http.put("/api/auth/password", () =>
    HttpResponse.json({
      data: { user: mockUser },
      meta: null,
      error: null,
    }),
  ),
];
