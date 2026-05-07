"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { acceptInvitationInputSchema } from "@/lib/api/schemas/auth";

export function AcceptInvitationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = acceptInvitationInputSchema.safeParse({
      token,
      password,
      password_confirmation: passwordConfirmation,
    });
    if (!parsed.success) {
      const msg =
        parsed.error.flatten().fieldErrors.password?.[0] ??
        parsed.error.flatten().fieldErrors.password_confirmation?.[0] ??
        parsed.error.flatten().fieldErrors.token?.[0] ??
        "Check the form and try again.";
      setError(msg);
      return;
    }

    setPending(true);
    try {
      const res = await fetch("/api/auth/accept-invitation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = (await res.json()) as {
        data?: unknown;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "Could not accept invitation.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4">
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
      <input type="hidden" name="token" value={token} />
      <div className="space-y-1.5">
        <Label htmlFor="invite-password">New password</Label>
        <Input
          id="invite-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(ev) => setPassword(ev.target.value)}
          className="w-full"
          required
          minLength={8}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="invite-password-2">Confirm password</Label>
        <Input
          id="invite-password-2"
          type="password"
          autoComplete="new-password"
          value={passwordConfirmation}
          onChange={(ev) => setPasswordConfirmation(ev.target.value)}
          className="w-full"
          required
          minLength={8}
        />
      </div>
      <Button type="submit" className="w-full" disabled={pending || !token}>
        {pending ? "Saving…" : "Activate account"}
      </Button>
      {!token ? (
        <p className="text-muted-foreground text-sm">
          Open this page from the invitation link in your email so the token is included.
        </p>
      ) : null}
    </form>
  );
}
