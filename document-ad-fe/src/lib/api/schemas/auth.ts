import { z } from "zod";

const organizationSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  timezone: z.string(),
});

export const userSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string().email(),
  phone: z.string().nullable(),
  user_type: z.string().nullable(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()).optional(),
  is_platform: z.boolean().optional(),
  /** Backend: `User::isPlatformSuperAdmin()` — full Spatie permission strings in Gate + `/me`. */
  platform_super_admin: z.boolean().optional(),
  organization: organizationSummarySchema.nullish(),
  email_verified_at: z.string().nullable(),
  phone_verified_at: z.string().nullable(),
  last_login_at: z.string().nullable(),
});
export type AuthUser = z.infer<typeof userSchema>;

export const loginInputSchema = z.object({
  email: z.string().trim().min(1).email().max(255),
  password: z.string().trim().min(8).max(128),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const authSessionSchema = z.object({
  token: z.string().min(1),
  token_type: z.literal("Bearer"),
  user: userSchema,
});
export type AuthSession = z.infer<typeof authSessionSchema>;

export const logoutAckSchema = z.object({
  logged_out: z.boolean(),
});

export const mentionNotificationSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  action_url: z.string().nullable(),
  request_id: z.string().uuid().nullable(),
  comment_id: z.string().uuid().nullable(),
  client_name: z.string().nullable(),
  actor_name: z.string().nullable(),
  read_at: z.string().nullable(),
  created_at: z.string().nullable(),
});

export const mentionNotificationListSchema = z.object({
  items: z.array(mentionNotificationSchema),
  meta: z.object({
    current_page: z.number().int().positive(),
    last_page: z.number().int().positive(),
    total: z.number().int().min(0),
    per_page: z.number().int().positive(),
  }),
});
