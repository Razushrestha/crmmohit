import type { Metadata } from "next";
import Link from "next/link";

import { OtpFlow } from "@/components/features/auth/otp-forms";

export const metadata: Metadata = {
  title: "Sign in with a code",
};

export default function OtpPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Sign in with a code
        </h1>
        <p className="text-muted-foreground text-sm">
          We&apos;ll send a one-time code to your email or mobile to verify
          it&apos;s you.
        </p>
      </header>

      <OtpFlow />

      <div className="space-y-2 text-center text-sm">
        <p className="text-muted-foreground">
          Internal user?{" "}
          <Link
            href="/login"
            className="text-foreground font-medium underline-offset-4 hover:underline"
          >
            Sign in with password
          </Link>
        </p>
      </div>
    </div>
  );
}
