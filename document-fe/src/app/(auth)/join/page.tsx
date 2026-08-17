import { Suspense } from "react";
import type { Metadata } from "next";

import { JoinReferralLanding } from "@/components/features/referral/join-referral-landing";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "You’re invited" };

function JoinShellFallback() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-full max-w-md" />
      <Skeleton className="h-4 w-full max-w-sm" />
    </div>
  );
}

export default function JoinPage() {
  return (
    <div className="space-y-8">
      <Suspense fallback={<JoinShellFallback />}>
        <JoinReferralLanding />
      </Suspense>
    </div>
  );
}
