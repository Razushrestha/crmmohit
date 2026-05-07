import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { LoginForm } from "@/components/features/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-muted-foreground text-sm">
          Internal users sign in with their work email and password.
        </p>
      </header>

      <Suspense fallback={<LoginFormSkeleton />}>
        <LoginForm />
      </Suspense>

      <div className="space-y-2 text-center text-sm">
        <p className="text-muted-foreground">
          Client applicant?{" "}
          <Link
            href="/otp"
            className="text-foreground font-medium underline-offset-4 hover:underline"
          >
            Sign in with a one-time code
          </Link>
        </p>
        <p className="text-muted-foreground">
          <Link
            href="/privacy"
            className="text-foreground font-medium underline-offset-4 hover:underline"
          >
            Privacy Policy
          </Link>
        </p>
      </div>
    </div>
  );
}

function LoginFormSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="bg-muted h-16 rounded-md" />
      <div className="bg-muted h-16 rounded-md" />
      <div className="bg-muted h-10 rounded-md" />
    </div>
  );
}
