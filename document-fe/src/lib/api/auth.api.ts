import "server-only";

import { apiFetch } from "./client";
import {
  authSessionSchema,
  logoutAckSchema,
  mentionNotificationListSchema,
  onboardingBusinessTypeListSchema,
  organizationSettingsSchema,
  otpRequestAckSchema,
  referralLedgerResponseSchema,
  userSchema,
  type ChangePasswordInput,
  type AcceptInvitationInput,
  type LoginInput,
  type UpdateOrganizationSettingsInput,
  type SmsVerifyInput,
  type TwilioVerifyInput,
  type RequestOtpInput,
  type UpdateMeInput,
  type VerifyOtpInput,
} from "./schemas/auth";
import { z } from "zod";

/**
 * Server-side auth API. Only import from BFF route handlers or RSC.
 */
export const authApi = {
  login(input: LoginInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/auth/login",
      body: input,
      schema: authSessionSchema,
    });
  },

  acceptInvitation(input: AcceptInvitationInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/auth/accept-invitation",
      body: {
        token: input.token,
        password: input.password,
        password_confirmation: input.password_confirmation,
      },
      schema: authSessionSchema,
    });
  },

  requestOtp(input: RequestOtpInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/auth/otp/request",
      body: input,
      schema: otpRequestAckSchema,
    });
  },

  verifyOtp(input: VerifyOtpInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/auth/otp/verify",
      body: input,
      schema: authSessionSchema,
    });
  },

  logout(bearerToken: string) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/auth/logout",
      bearerToken,
      schema: logoutAckSchema,
    });
  },

  me(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/me",
      bearerToken,
      schema: userSchema,
    });
  },

  notifications(
    bearerToken: string,
    options?: { unread?: boolean; per_page?: number; page?: number },
  ) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/me/notifications",
      bearerToken,
      searchParams: {
        unread: options?.unread ? "1" : undefined,
        per_page: options?.per_page ?? 20,
        page: options?.page ?? 1,
      },
      schema: mentionNotificationListSchema,
    });
  },

  markNotificationRead(bearerToken: string, notificationId: string) {
    return apiFetch({
      method: "POST",
      path: `/api/v1/me/notifications/${notificationId}/read`,
      bearerToken,
      schema: z.object({
        read: z.literal(true),
        id: z.string(),
      }),
    });
  },

  markAllNotificationsRead(bearerToken: string) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/me/notifications/read-all",
      bearerToken,
      schema: z.object({
        read_all: z.literal(true),
      }),
    });
  },

  updateMe(bearerToken: string, input: UpdateMeInput) {
    const body: {
      name: string;
      phone: string | null;
      contact_email: string | null;
      notify_copy_to_contact: boolean;
    } = {
      name: input.name,
      phone: input.phone === "" ? null : input.phone,
      contact_email: input.contact_email.trim() === "" ? null : input.contact_email.trim(),
      notify_copy_to_contact: input.notify_copy_to_contact,
    };
    return apiFetch({
      method: "PATCH",
      path: "/api/v1/me",
      bearerToken,
      body,
      schema: userSchema,
    });
  },

  changePassword(bearerToken: string, input: ChangePasswordInput) {
    return apiFetch({
      method: "PUT",
      path: "/api/v1/me/password",
      bearerToken,
      body: input,
      schema: userSchema,
    });
  },

  setBusinessTypeOnboarding(
    bearerToken: string,
    input: { business_category_uuid: string },
  ) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/onboarding/business-type",
      bearerToken,
      body: input,
      schema: userSchema,
    });
  },

  onboardingBusinessTypes(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/onboarding/business-types",
      bearerToken,
      schema: onboardingBusinessTypeListSchema,
    });
  },

  organizationSettings(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/settings/organization",
      bearerToken,
      schema: organizationSettingsSchema,
    });
  },

  updateOrganizationSettings(
    bearerToken: string,
    input: UpdateOrganizationSettingsInput,
  ) {
    return apiFetch({
      method: "PATCH",
      path: "/api/v1/settings/organization",
      bearerToken,
      body: input,
      schema: organizationSettingsSchema,
    });
  },

  verifyOrganizationTwilio(bearerToken: string, input: TwilioVerifyInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/settings/organization/integrations/twilio/verify",
      bearerToken,
      body: input,
      schema: z.object({ ok: z.literal(true) }),
    });
  },

  verifyOrganizationSms(bearerToken: string, input: SmsVerifyInput) {
    return apiFetch({
      method: "POST",
      path: "/api/v1/settings/organization/integrations/sms/verify",
      bearerToken,
      body: input,
      schema: z.object({ ok: z.literal(true) }),
    });
  },

  referralLedger(bearerToken: string) {
    return apiFetch({
      method: "GET",
      path: "/api/v1/referral/ledger",
      bearerToken,
      schema: referralLedgerResponseSchema,
    });
  },
} as const;
