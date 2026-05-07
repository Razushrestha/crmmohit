import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

const isProd = process.env.NODE_ENV === "production";

/**
 * Local `next dev` can run without a `.env` when NODE_ENV is not `production`.
 * In production, `BACKEND_URL` and `SESSION_SECRET` must be set explicitly.
 */
const devBackendUrl = "http://127.0.0.1:8000";
/** 32+ chars. Dev-only; never use for deployed environments. */
const devSessionSecret =
  "dev-smartdocs-ad-session-secret-rotate-in-prod-please";

export const env = createEnv({
  server: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    BACKEND_URL: z
      .string()
      .url()
      .refine((v) => !v.endsWith("/"), "BACKEND_URL must not end with /"),
    SESSION_SECRET: z.string().min(32),
    /** Distinct from tenant app so both can be used on the same host during dev. */
    SESSION_COOKIE_NAME: z.string().default("smartdocs_ad_session"),
    BACKEND_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  },
  client: {
    NEXT_PUBLIC_APP_NAME: z.string().default("SmartDocs Admin"),
    /**
     * Optional: URL of the tenant SmartDocs app (e.g. http://localhost:3000)
     * for “Open broker portal” from the platform shell.
     */
    NEXT_PUBLIC_TENANT_APP_URL: z.string().url().optional().or(z.literal("")),
    /**
     * Optional: shown on the login page in development only, so the hint matches
     * Laravel `SEED_PLATFORM_EMAIL` / `SEED_PLATFORM_PASSWORD` when customized.
     */
    NEXT_PUBLIC_SEED_PLATFORM_EMAIL: z.string().optional(),
    NEXT_PUBLIC_SEED_PLATFORM_PASSWORD: z.string().optional(),
  },
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    BACKEND_URL: isProd
      ? process.env.BACKEND_URL
      : (process.env.BACKEND_URL ?? devBackendUrl),
    SESSION_SECRET: isProd
      ? process.env.SESSION_SECRET
      : (process.env.SESSION_SECRET ?? devSessionSecret),
    SESSION_COOKIE_NAME: process.env.SESSION_COOKIE_NAME,
    BACKEND_TIMEOUT_MS: process.env.BACKEND_TIMEOUT_MS,
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_TENANT_APP_URL: process.env.NEXT_PUBLIC_TENANT_APP_URL,
    NEXT_PUBLIC_SEED_PLATFORM_EMAIL: process.env.NEXT_PUBLIC_SEED_PLATFORM_EMAIL,
    NEXT_PUBLIC_SEED_PLATFORM_PASSWORD: process.env.NEXT_PUBLIC_SEED_PLATFORM_PASSWORD,
  },
  emptyStringAsUndefined: true,
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1",
});
