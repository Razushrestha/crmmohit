"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { ApiError } from "@/lib/api/errors";
import { toUserMessage } from "@/lib/api/form-errors";
import { http } from "@/lib/api/http";
import type { AuthUser } from "@/lib/api/schemas/auth";
import { env } from "@/lib/env";

const DEMO_PLATFORM_EMAIL =
  env.NEXT_PUBLIC_SEED_PLATFORM_EMAIL?.trim() || "platform@smartdocs.local";
const DEMO_PLATFORM_PASSWORD =
  env.NEXT_PUBLIC_SEED_PLATFORM_PASSWORD?.trim() || "Platform!12345";

export function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const nextPath = search.get("next") || "/";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await http<{ user: AuthUser }>("/api/auth/login", {
        method: "POST",
        body: { email, password },
      });
      router.push(nextPath.startsWith("/") ? nextPath : "/");
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(toUserMessage(caught));
        return;
      }
      setError(
        caught instanceof Error ? caught.message : "Could not sign in.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-sm space-y-4">
      {error ? (
        <p className="text-destructive border-destructive/50 bg-destructive/10 rounded border px-3 py-2 text-sm">
          {error}
        </p>
      ) : null}
      <div>
        <label
          className="text-muted-foreground mb-1 block text-sm"
          htmlFor="email"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          className="border-input bg-card w-full rounded border px-3 py-2 text-sm"
          value={email}
          onChange={(ev) => setEmail(ev.target.value)}
          required
        />
      </div>
      <div>
        <label
          className="text-muted-foreground mb-1 block text-sm"
          htmlFor="password"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          className="border-input bg-card w-full rounded border px-3 py-2 text-sm"
          value={password}
          onChange={(ev) => setPassword(ev.target.value)}
          required
          minLength={8}
        />
      </div>
      <button
        type="submit"
        className="bg-primary text-primary-foreground hover:bg-primary/90 w-full rounded py-2 text-sm font-medium disabled:opacity-50"
        disabled={pending}
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
      {process.env.NODE_ENV === "development" ? (
        <div className="text-muted-foreground border-border rounded-md border bg-muted/40 px-3 py-2 text-xs leading-relaxed">
          <p className="font-medium text-foreground">Platform operator demo</p>
          <p className="mt-1">
            After{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
              php artisan migrate:fresh --seed
            </code>{" "}
            in <code className="text-[11px]">document-be</code>, sign in with:
          </p>
          <dl className="mt-2 space-y-1.5 border-border/80 border-t pt-2">
            <div className="grid grid-cols-[4.5rem_1fr] items-baseline gap-x-2 gap-y-0.5">
              <dt className="text-muted-foreground shrink-0">Email</dt>
              <dd className="min-w-0">
                <code className="text-foreground wrap-break-word block text-[11px]">
                  {DEMO_PLATFORM_EMAIL}
                </code>
              </dd>
            </div>
            <div className="grid grid-cols-[4.5rem_1fr] items-baseline gap-x-2 gap-y-0.5">
              <dt className="text-muted-foreground shrink-0">Password</dt>
              <dd className="min-w-0">
                <code className="text-foreground wrap-break-word block text-[11px]">
                  {DEMO_PLATFORM_PASSWORD}
                </code>
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-[11px]">
            Match these to <code className="text-[11px]">SEED_PLATFORM_EMAIL</code> /{" "}
            <code className="text-[11px]">SEED_PLATFORM_PASSWORD</code> in Laravel, or set{" "}
            <code className="text-[11px]">NEXT_PUBLIC_SEED_PLATFORM_*</code> here so this box stays in sync.
          </p>
          <p className="mt-2 text-[11px]">
            Tenant broker accounts cannot open this console — use the broker portal app instead.
          </p>
        </div>
      ) : null}
    </form>
  );
}
