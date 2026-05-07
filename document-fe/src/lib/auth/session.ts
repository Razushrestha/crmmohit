import "server-only";

import { cookies } from "next/headers";

import { env } from "@/lib/env";
import type { AuthUser } from "@/lib/api/schemas/auth";

type SessionPayload = {
  /** Sanctum bearer token issued by Laravel. */
  token: string;
  /** Minimal user projection cached for UI chrome (not authz). */
  user: AuthUser;
  /** Seconds since epoch when this cookie was minted. */
  issuedAt: number;
};

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days

const encoder = new TextEncoder();
let hmacKeyPromise: Promise<CryptoKey> | null = null;

function getHmacKey(): Promise<CryptoKey> {
  if (!hmacKeyPromise) {
    hmacKeyPromise = crypto.subtle.importKey(
      "raw",
      encoder.encode(env.SESSION_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
  }
  return hmacKeyPromise;
}

async function hmac(value: string): Promise<string> {
  const key = await getHmacKey();
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(value),
  );
  return Buffer.from(signature).toString("base64url");
}

function base64UrlEncode(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function base64UrlDecode(value: string): string {
  return Buffer.from(value, "base64url").toString("utf8");
}

async function sign(payload: SessionPayload): Promise<string> {
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = await hmac(body);
  return `${body}.${signature}`;
}

async function verify(
  value: string | undefined,
): Promise<SessionPayload | null> {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 2) return null;
  const [body, signature] = parts as [string, string];
  const expected = await hmac(body);
  if (expected !== signature) return null;
  try {
    return JSON.parse(base64UrlDecode(body)) as SessionPayload;
  } catch {
    return null;
  }
}

export async function setSession(payload: {
  token: string;
  user: AuthUser;
}): Promise<void> {
  const cookieStore = await cookies();
  const signed = await sign({
    token: payload.token,
    user: payload.user,
    issuedAt: Math.floor(Date.now() / 1000),
  });

  cookieStore.set({
    name: env.SESSION_COOKIE_NAME,
    value: signed,
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set({
    name: env.SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(env.SESSION_COOKIE_NAME)?.value;
  return verify(raw);
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHENTICATED");
  }
  return session;
}
