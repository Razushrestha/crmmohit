import { z } from "zod";

import { userSchema } from "./auth";

export const teamMemberSchema = userSchema;

export const teamListSchema = z.object({
  items: z.array(teamMemberSchema),
  meta: z.object({
    current_page: z.number().int().positive(),
    last_page: z.number().int().positive(),
    total: z.number().int().min(0),
    per_page: z.number().int().positive(),
  }),
});

export const teamDeleteSchema = z.object({
  deleted: z.literal(true),
});

export const teamCreateSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional().nullable(),
  password: z.string().min(8),
  password_confirmation: z.string().min(8),
  role: z.enum(["admin", "broker", "operations"]),
});

export const teamUpdateSchema = z.object({
  name: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional().nullable(),
  password: z.string().min(8).optional(),
  password_confirmation: z.string().min(8).optional(),
  role: z.enum(["admin", "broker", "operations"]).optional(),
});

export type TeamList = z.infer<typeof teamListSchema>;
export type TeamMember = z.infer<typeof teamMemberSchema>;
export type TeamCreateInput = z.infer<typeof teamCreateSchema>;
export type TeamUpdateInput = z.infer<typeof teamUpdateSchema>;
