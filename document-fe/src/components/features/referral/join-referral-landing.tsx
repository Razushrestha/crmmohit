"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { REFERRAL_CODE_STORAGE_KEY } from "@/lib/referral-storage";

/**
 * Persists `?ref=` for later flows (e.g. platform org provisioning with a referral).
 */
function useStoreReferralParam() {
  const search = useSearchParams();
  const ref = search.get("ref");

  React.useEffect(() => {
    if (!ref || ref.trim() === "") return;
    const normalized = ref.trim().toUpperCase();
    try {
      localStorage.setItem(REFERRAL_CODE_STORAGE_KEY, normalized);
    } catch {
      /* private mode or quota */
    }
  }, [ref]);
}

export function JoinReferralLanding() {
  useStoreReferralParam();
  return (
    <div className="space-y-6 text-center sm:text-left">
      <h1 className="text-2xl font-semibold tracking-tight">You&apos;re invited</h1>
      <p className="text-muted-foreground text-pretty text-sm">
        This link helps us credit the colleague who shared SmartDocs with you.
        We&apos;ve saved your invitation code in this browser for when your
        account is set up.
      </p>
      <p className="text-muted-foreground text-pretty text-sm">
        Continue to sign in to your existing workspace, or get started with your
        team when your organisation is provisioned.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
        <Button asChild>
          <Link href="/login">Sign in</Link>
        </Button>
        <Button asChild variant="outline">
          <a href="mailto:support@smartdocs.local">Contact support</a>
        </Button>
      </div>
    </div>
  );
}
