import { z } from "zod";

/** Matches `App\Domain\Enums\OtpChannel`. */
export const otpChannelSchema = z.enum(["email", "sms"]);
export type OtpChannel = z.infer<typeof otpChannelSchema>;

/** Login form schema — mirrors `LoginRequest` on the backend. */
export const loginInputSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address")
    .max(255, "Email is too long"),
  password: z
    .string()
    .trim()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

/** Tenant primary admin completes invitation — mirrors `AcceptTenantAdminInvitationRequest`. */
export const acceptInvitationInputSchema = z
  .object({
    token: z.string().min(32, "Invitation link is invalid or incomplete"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    password_confirmation: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: "Passwords do not match",
    path: ["password_confirmation"],
  });
export type AcceptInvitationInput = z.infer<typeof acceptInvitationInputSchema>;

/** OTP request form schema — mirrors `RequestOtpRequest`. */
export const requestOtpInputSchema = z.object({
  channel: otpChannelSchema,
  identifier: z
    .string()
    .min(1, "Email or phone is required")
    .max(255, "Value is too long")
    .trim(),
});
export type RequestOtpInput = z.infer<typeof requestOtpInputSchema>;

/** OTP verify form schema — mirrors `VerifyOtpRequest` (6 digit code). */
export const verifyOtpInputSchema = z.object({
  channel: otpChannelSchema.optional(),
  identifier: z.string().min(1, "Identifier is required").max(255),
  code: z
    .string()
    .min(1, "Verification code is required")
    .regex(/^\d{6}$/u, "Enter the 6-digit code you received"),
});
export type VerifyOtpInput = z.infer<typeof verifyOtpInputSchema>;

/** Mirrors org vertical in Laravel `BusinessType` + `UserResource`. */
export const businessTypeValueSchema = z.string().min(1).max(64);
export type BusinessTypeValue = z.infer<typeof businessTypeValueSchema>;

export const setBusinessTypeOnboardingInputSchema = z.object({
  business_category_uuid: z.string().uuid(),
});
export type SetBusinessTypeOnboardingInput = z.infer<
  typeof setBusinessTypeOnboardingInputSchema
>;

export const onboardingBusinessTypeOptionSchema = z.object({
  id: z.string().uuid(),
  key: businessTypeValueSchema,
  label: z.string().min(1).max(120),
});
export const onboardingBusinessTypeListSchema = z.object({
  items: z.array(onboardingBusinessTypeOptionSchema),
});
export type OnboardingBusinessTypeOption = z.infer<
  typeof onboardingBusinessTypeOptionSchema
>;

/** `App\Domain\Enums\MessagingDriver` (SMS senders) */
export const messagingDriverSchema = z.enum([
  "twilio",
  "clicksend",
  "telnyx",
  "plivo",
  "vonage",
  "messagebird",
  "sinch",
]);
export type MessagingDriver = z.infer<typeof messagingDriverSchema>;

const organizationMessagingForApiSchema = z.object({
  driver: z.string().nullable(),
  is_configured: z.boolean(),
  twilio: z
    .object({
      account_sid: z.string().optional().nullable(),
      from_number: z.string().optional().nullable(),
    })
    .optional(),
  clicksend: z
    .object({
      username: z.string().optional().nullable(),
      from_number: z.string().optional().nullable(),
    })
    .optional(),
  telnyx: z
    .object({
      from_number: z.string().optional().nullable(),
      messaging_profile_id: z.string().optional().nullable(),
    })
    .optional(),
  plivo: z
    .object({
      auth_id: z.string().optional().nullable(),
      from_number: z.string().optional().nullable(),
    })
    .optional(),
  vonage: z
    .object({
      api_key: z.string().optional().nullable(),
      from_number: z.string().optional().nullable(),
    })
    .optional(),
  messagebird: z
    .object({
      from_number: z.string().optional().nullable(),
    })
    .optional(),
  sinch: z
    .object({
      service_plan_id: z.string().optional().nullable(),
      from_number: z.string().optional().nullable(),
      api_host: z.string().optional().nullable(),
    })
    .optional(),
});

const organizationSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  timezone: z.string(),
  business_type: businessTypeValueSchema.nullable().optional(),
  business_category_uuid: z.string().uuid().nullable().optional(),
  /** Merged with org settings defaults (UserResource /me). */
  ui: z
    .object({
      sidebar_variant: z.enum(["inset", "floating", "minimal"]),
      sidebar_style: z.enum(["plain", "colored", "gradient"]),
      density: z.enum(["compact", "comfortable", "spacious"]),
      start_screen: z
        .enum(["dashboard", "requests", "templates", "analytics"]),
    })
    .optional(),
  settings: z
    .object({
      branding: z
        .object({
          logo_dark_url: z.string().nullable(),
          logo_light_url: z.string().nullable(),
          favicon_url: z.string().nullable(),
          title_text: z.string().nullable(),
          footer_text: z.string().nullable(),
          company_mobile: z.string().nullable(),
          company_address: z.string().nullable(),
          theme_color: z.string().nullable(),
        })
        .optional(),
      email: z
        .object({
          invitation_template: z
            .enum(["classic", "modern", "regular"])
            .nullable(),
        })
        .optional(),
      sms: z
        .object({
          invitation_template: z
            .enum(["short", "standard", "detailed"])
            .nullable(),
        })
        .optional(),
      integrations: z
        .object({
          twilio: z.object({
            account_sid: z.string().nullable(),
            from_number: z.string().nullable(),
            is_configured: z.boolean(),
          }),
          messaging: organizationMessagingForApiSchema.optional(),
        })
        .optional(),
    })
    .optional(),
});

export const referralProgramInfoSchema = z.object({
  code: z.string(),
  link: z.string(),
  credit_balance_cents: z.number().int().nonnegative(),
  reward_rate_percent: z.number().int(),
  reward_window: z.string(),
  summary: z.string(),
});

export const referralLedgerItemSchema = z.object({
  id: z.string(),
  source: z.string(),
  base_amount_cents: z.number().int().nonnegative(),
  credit_amount_cents: z.number().int().nonnegative(),
  created_at: z.string().optional().nullable(),
});

export const referralLedgerResponseSchema = z.object({
  items: z.array(referralLedgerItemSchema),
});

export type ReferralProgramInfo = z.infer<typeof referralProgramInfoSchema>;
export type ReferralLedgerItem = z.infer<typeof referralLedgerItemSchema>;

export const notificationUiKindSchema = z.enum(["success", "warning", "error", "info"]);

export const mentionNotificationSchema = z.object({
  id: z.string(),
  type: z.string(),
  ui_kind: notificationUiKindSchema.catch("info"),
  title: z.string(),
  message: z.string(),
  action_url: z.string().nullable(),
  link_path: z.string().nullable(),
  request_id: z.string().uuid().nullable(),
  document_uuid: z.string().uuid().nullable(),
  comment_id: z.string().uuid().nullable(),
  entity_type: z.string().nullable(),
  entity_id: z.string().nullable(),
  client_name: z.string().nullable(),
  actor_name: z.string().nullable(),
  read: z.boolean().catch(false),
  read_at: z.string().nullable(),
  created_at: z.string().nullable(),
});
export type MentionNotification = z.infer<typeof mentionNotificationSchema>;

export const mentionNotificationListSchema = z.object({
  items: z.array(mentionNotificationSchema),
  meta: z.object({
    current_page: z.number().int().positive(),
    last_page: z.number().int().positive(),
    total: z.number().int().min(0),
    per_page: z.number().int().positive(),
    unread_total: z.number().int().min(0),
  }),
});
export type MentionNotificationList = z.infer<typeof mentionNotificationListSchema>;

export const userSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string().email(),
  phone: z.string().nullable(),
  user_type: z.string().nullable(),
  roles: z.array(z.string()),
  /**
   * Effective Spatie permissions (from roles + direct), backend `UserResource`.
   * Omitted in older clients; use `userHasPermission` which treats as [].
   */
  permissions: z.array(z.string()).optional(),
  is_platform: z.boolean().optional(),
  platform_super_admin: z.boolean().optional(),
  /** API can send explicit `null` when the user is not in an org context. */
  organization: organizationSummarySchema.nullish(),
  email_verified_at: z.string().nullable(),
  phone_verified_at: z.string().nullable(),
  last_login_at: z.string().nullable(),
  /**
   * Optional work inbox: product email stays FROM the system (e.g. noreply@…); a
   * copy can be BCC’d here when `notify_copy_to_contact` is true.
   */
  contact_email: z.string().email().nullable().optional(),
  notify_copy_to_contact: z.boolean().optional(),
  /** Present for internal, non-platform tenant staff (see Laravel `UserResource`). */
  referral: referralProgramInfoSchema.nullish().optional(),
});
export type AuthUser = z.infer<typeof userSchema>;

export const organizationSettingsSchema = z.object({
  organization_id: z.string().uuid(),
  business_type: businessTypeValueSchema.nullable(),
  settings: z.object({
    branding: z.object({
      logo_dark_url: z.string().nullable(),
      logo_light_url: z.string().nullable(),
      favicon_url: z.string().nullable(),
      title_text: z.string().nullable(),
      footer_text: z.string().nullable(),
      company_mobile: z.string().nullable(),
      company_address: z.string().nullable(),
      theme_color: z.string().nullable(),
    }),
    ui: z.object({
      sidebar_variant: z.enum(["inset", "floating", "minimal"]),
      sidebar_style: z.enum(["plain", "colored", "gradient"]),
      density: z.enum(["compact", "comfortable", "spacious"]),
      start_screen: z.enum(["dashboard", "requests", "templates", "analytics"]),
    }),
    email: z.object({
      invitation_template: z.enum(["classic", "modern", "regular"]),
    }),
    sms: z.object({
      invitation_template: z.enum(["short", "standard", "detailed"]),
    }),
    documents: z
      .object({
        allow_portal_upload_after_due_at: z.boolean(),
      })
      .optional(),
    integrations: z.object({
      twilio: z.object({
        account_sid: z.string().nullable(),
        from_number: z.string().nullable(),
        is_configured: z.boolean(),
      }),
      messaging: organizationMessagingForApiSchema,
    }),
  }),
});
export type OrganizationSettings = z.infer<typeof organizationSettingsSchema>;

export const updateOrganizationSettingsInputSchema = z.object({
  settings: organizationSettingsSchema.shape.settings.partial().refine(
    (v) => Object.keys(v).length > 0,
    "Provide at least one settings section",
  ),
});

export const twilioVerifyInputSchema = z.object({
  account_sid: z
    .string()
    .min(30)
    .max(64)
    .regex(/^AC[a-fA-F0-9]{32}$/, "Use your Twilio Account SID (starts with AC)"),
  auth_token: z
    .string()
    .min(8, "Token is too short")
    .max(200, "Token is too long"),
  from_number: z
    .string()
    .regex(
      /^\+[1-9]\d{1,14}$/u,
      "From number in E.164, e.g. +61412345678",
    ),
});
export type TwilioVerifyInput = z.infer<typeof twilioVerifyInputSchema>;

export const twilioVerifyResultSchema = z.object({
  ok: z.literal(true),
});

/**
 * BFF + Laravel `VerifyOrganizationSmsRequest` (flat; driver-specific fields sent).
 * Secrets are not persisted by the verify call.
 */
export const smsVerifyInputSchema = z
  .object({
    driver: messagingDriverSchema,
    from_number: z
      .string()
      .regex(/^\+[1-9]\d{1,14}$/u, "From number in E.164"),
    account_sid: z.string().optional(),
    auth_token: z.string().optional(),
    api_key: z.string().optional(),
    username: z.string().optional(),
    messaging_profile_id: z.string().optional(),
    auth_id: z.string().optional(),
    api_secret: z.string().optional(),
    access_key: z.string().optional(),
    service_plan_id: z.string().optional(),
    api_token: z.string().optional(),
    api_host: z.string().optional(),
  });
export type SmsVerifyInput = z.infer<typeof smsVerifyInputSchema>;
export const smsVerifyResultSchema = z.object({ ok: z.literal(true) });

export type UpdateOrganizationSettingsInput = z.infer<
  typeof updateOrganizationSettingsInputSchema
>;

/** Mirrors `UpdateMeRequest` (Laravel) — BFF and PATCH `/api/v1/me`. */
export const updateMeInputSchema = z.object({
  name: z.string().min(1, "Name is required").max(255, "Name is too long"),
  phone: z
    .string()
    .max(32, "Phone is too long")
    .regex(
      /^$|^[\d+\-\s().]+$/u,
      "Use digits, spaces, and ()-+ only",
    ),
  contact_email: z
    .string()
    .max(255, "Email is too long")
    .refine(
      (s) => {
        const t = s.trim();
        if (t === "") return true;
        return z.string().email().safeParse(t).success;
      },
      { message: "Enter a valid email or leave this blank" },
    ),
  notify_copy_to_contact: z.boolean(),
});
export type UpdateMeInput = z.infer<typeof updateMeInputSchema>;

/** Mirrors `ChangePasswordRequest` + `Password::defaults()` (server is authoritative). */
export const changePasswordInputSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    password_confirmation: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: "New passwords do not match",
    path: ["password_confirmation"],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;

/** Login / OTP verify both return `{ token, token_type, user }`. */
export const authSessionSchema = z.object({
  token: z.string().min(1),
  token_type: z.literal("Bearer"),
  user: userSchema,
});
export type AuthSession = z.infer<typeof authSessionSchema>;

/**
 * OTP request acknowledgement — mirrors `OtpController::request` success body.
 *
 * Backend contract: `{ data: { sent: true, expires_in_seconds: number } }`.
 * Channel/identifier are not echoed back; the UI already has them from the form.
 */
export const otpRequestAckSchema = z.object({
  sent: z.boolean(),
  expires_in_seconds: z.number().int().positive(),
});
export type OtpRequestAck = z.infer<typeof otpRequestAckSchema>;

export const logoutAckSchema = z.object({
  logged_out: z.boolean(),
});
