"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import type {
  AuthUser,
  ChangePasswordInput,
  MentionNotificationList,
  LoginInput,
  OrganizationSettings,
  OnboardingBusinessTypeOption,
  OtpRequestAck,
  ReferralLedgerItem,
  RequestOtpInput,
  SetBusinessTypeOnboardingInput,
  UpdateOrganizationSettingsInput,
  UpdateMeInput,
  VerifyOtpInput,
} from "@/lib/api/schemas/auth";
import { useSessionStore } from "@/stores/session-store";

export const authKeys = {
  me: ["auth", "me"] as const,
  notifications: (unreadOnly: boolean) => ["auth", "notifications", unreadOnly] as const,
  /** Recent notifications for header bell (`per_page` varies). */
  notificationsRecent: (perPage: number) =>
    ["auth", "notifications", "recent", perPage] as const,
  orgSettings: ["auth", "org-settings"] as const,
  referralLedger: ["auth", "referral-ledger"] as const,
  onboardingBusinessTypes: ["auth", "onboarding-business-types"] as const,
};

export function useMe(enabled = true) {
  const setUser = useSessionStore((s) => s.setUser);

  return useQuery({
    queryKey: authKeys.me,
    enabled,
    queryFn: async () => {
      const result = await http<{ user: AuthUser }>("/api/auth/me");
      setUser(result.user);
      return result.user;
    },
  });
}

export function useReferralLedger(enabled = true) {
  return useQuery({
    queryKey: authKeys.referralLedger,
    enabled,
    queryFn: async () => {
      const result = await http<{ items: ReferralLedgerItem[] }>(
        "/api/auth/referral/ledger",
      );
      return result;
    },
  });
}

export function useMentionNotifications(options?: {
  unreadOnly?: boolean;
  enabled?: boolean;
  /** Passed through as `per_page` (default 20). */
  perPage?: number;
}) {
  const unreadOnly = options?.unreadOnly ?? false;
  const enabled = options?.enabled ?? true;
  const perPage = options?.perPage ?? 20;

  const qs = new URLSearchParams();
  if (unreadOnly) qs.set("unread", "1");
  qs.set("per_page", String(perPage));
  const suffix = qs.toString();

  return useQuery({
    queryKey: unreadOnly
      ? ([...authKeys.notifications(true), perPage] as const)
      : authKeys.notificationsRecent(perPage),
    enabled,
    queryFn: () =>
      http<MentionNotificationList>(`/api/auth/notifications?${suffix}`),
    staleTime: 15_000,
    refetchInterval: unreadOnly ? false : 25_000,
  });
}

export function useMarkMentionNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      http<{ read: true; id: string }>(`/api/auth/notifications/${id}/read`, {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["auth", "notifications"] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      http<{ read_all: true }>("/api/auth/notifications/read-all", {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["auth", "notifications"] });
    },
  });
}

export function useLogin() {
  const setUser = useSessionStore((s) => s.setUser);
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (input: LoginInput) =>
      http<{ user: AuthUser }>("/api/auth/login", {
        method: "POST",
        body: input,
      }),
    onSuccess: ({ user }) => {
      setUser(user);
      qc.setQueryData(authKeys.me, user);
    },
  });
}

export function useRequestOtp() {
  return useMutation({
    mutationFn: (input: RequestOtpInput) =>
      http<OtpRequestAck>("/api/auth/otp/request", {
        method: "POST",
        body: input,
      }),
  });
}

export function useVerifyOtp() {
  const setUser = useSessionStore((s) => s.setUser);
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (input: VerifyOtpInput) =>
      http<{ user: AuthUser }>("/api/auth/otp/verify", {
        method: "POST",
        body: input,
      }),
    onSuccess: ({ user }) => {
      setUser(user);
      qc.setQueryData(authKeys.me, user);
    },
  });
}

export function useLogout() {
  const clear = useSessionStore((s) => s.clear);
  const qc = useQueryClient();

  return useMutation({
    mutationFn: () =>
      http<{ logged_out: boolean }>("/api/auth/logout", { method: "POST" }),
    onSuccess: () => {
      clear();
      qc.removeQueries({ queryKey: authKeys.me });
    },
  });
}

export function useUpdateProfile() {
  const setUser = useSessionStore((s) => s.setUser);
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateMeInput) =>
      http<{ user: AuthUser }>("/api/auth/me", {
        method: "PATCH",
        body: input,
      }),
    onSuccess: ({ user }) => {
      setUser(user);
      qc.setQueryData(authKeys.me, user);
    },
  });
}

export function useSetBusinessTypeOnboarding() {
  const setUser = useSessionStore((s) => s.setUser);
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (input: SetBusinessTypeOnboardingInput) =>
      http<{ user: AuthUser }>("/api/auth/onboarding/business-type", {
        method: "POST",
        body: input,
      }),
    onSuccess: ({ user }) => {
      setUser(user);
      qc.setQueryData(authKeys.me, user);
    },
  });
}

export function useOnboardingBusinessTypes(enabled = true) {
  return useQuery({
    queryKey: authKeys.onboardingBusinessTypes,
    enabled,
    queryFn: () =>
      http<{ items: OnboardingBusinessTypeOption[] }>(
        "/api/auth/onboarding/business-type",
      ),
    staleTime: 5 * 60 * 1000,
  });
}

export function useChangePassword() {
  const setUser = useSessionStore((s) => s.setUser);
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      http<{ user: AuthUser }>("/api/auth/password", {
        method: "PUT",
        body: input,
      }),
    onSuccess: ({ user }) => {
      setUser(user);
      qc.setQueryData(authKeys.me, user);
    },
  });
}

export function useOrganizationSettings(enabled = true) {
  return useQuery({
    queryKey: authKeys.orgSettings,
    enabled,
    queryFn: () => http<OrganizationSettings>("/api/auth/settings/organization"),
    /** Avoid resetting the Brand form on refocus; local editors sync from initial fetch + save. */
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useUpdateOrganizationSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateOrganizationSettingsInput) =>
      http<OrganizationSettings>("/api/auth/settings/organization", {
        method: "PATCH",
        body: input,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: authKeys.orgSettings });
      qc.invalidateQueries({ queryKey: authKeys.me });
    },
  });
}
