import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

const isProd = process.env.NODE_ENV === "production";

/** Same origin as `document-be` after `php artisan serve` (no trailing slash). */
const devBackendUrl = "http://127.0.0.1:8000";

/** Dev-only; production must set SESSION_SECRET explicitly. 32+ chars. */
const devSessionSecret =
  "dev-smartdocs-portal-bff-session-secret-rotate-in-prod-please";

export const env = createEnv({
  server: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    /** Laravel API base URL (e.g. http://127.0.0.1:8000). No trailing slash. */
    BACKEND_URL: z
      .string()
      .url()
      .refine((v) => !v.endsWith("/"), "BACKEND_URL must not end with /"),

    /** 32+ byte secret used to derive the session cookie signing key. */
    SESSION_SECRET: z.string().min(32),

    /** Cookie name for the httpOnly BFF session. */
    SESSION_COOKIE_NAME: z.string().default("smartdocs_session"),

    /** Timeout (ms) for upstream Laravel calls. Default 30s; sync-mail + SMTP can exceed 10s. */
    BACKEND_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  },
  client: {
    NEXT_PUBLIC_APP_NAME: z.string().default("SmartDocs Portal"),
    /** Shown in Privacy Policy, emails, and legal copy. */
    NEXT_PUBLIC_COMPANY_NAME: z.string().min(1).default("SmartDocs"),
    /** Public site / app origin for link targets in legal pages (no trailing path). */
    NEXT_PUBLIC_APP_ORIGIN: z.string().url().default("http://localhost:3000"),
    NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL: z
      .string()
      .email()
      .default("privacy@smartdocs.local"),
    NEXT_PUBLIC_PRIVACY_EFFECTIVE_DATE: z.string().min(1).default("26 April 2026"),
    NEXT_PUBLIC_LEGAL_VERSION: z.string().min(1).default("1.1"),
    /** Primary jurisdiction string in legal copy (not legal advice). */
    NEXT_PUBLIC_LEGAL_JURISDICTION: z.string().min(1).default("Australia"),
    NEXT_PUBLIC_COMPANY_POSTAL_ADDRESS: z
      .string()
      .min(1)
      .default("Address on request—contact us by email for postal details."),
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
    NEXT_PUBLIC_COMPANY_NAME: process.env.NEXT_PUBLIC_COMPANY_NAME,
    NEXT_PUBLIC_APP_ORIGIN: process.env.NEXT_PUBLIC_APP_ORIGIN,
    NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL: process.env.NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL,
    NEXT_PUBLIC_PRIVACY_EFFECTIVE_DATE: process.env.NEXT_PUBLIC_PRIVACY_EFFECTIVE_DATE,
    NEXT_PUBLIC_LEGAL_VERSION: process.env.NEXT_PUBLIC_LEGAL_VERSION,
    NEXT_PUBLIC_LEGAL_JURISDICTION: process.env.NEXT_PUBLIC_LEGAL_JURISDICTION,
    NEXT_PUBLIC_COMPANY_POSTAL_ADDRESS: process.env.NEXT_PUBLIC_COMPANY_POSTAL_ADDRESS,
  },
  emptyStringAsUndefined: true,
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1",
});
