"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { useMe } from "@/hooks/use-auth";
import { requiresBusinessTypeSelection } from "@/lib/auth/post-auth-destination";

type Props = {
  children: React.ReactNode;
};

/**
 * Blocks the main app until the tenant has completed mandatory business-type
 * onboarding (industry governs default templates and categories on the server).
 */
export function OnboardingGate({ children }: Props) {
  const router = useRouter();
  const { data: user, isLoading, isError } = useMe();

  const mustSelect = user ? requiresBusinessTypeSelection(user) : false;

  React.useEffect(() => {
    if (isLoading || isError || !user) {
      return;
    }
    if (mustSelect) {
      router.replace("/onboarding/business-type");
    }
  }, [isLoading, isError, user, mustSelect, router]);

  if (isLoading) {
    return <GateScreen label="Loading your workspace…" />;
  }
  if (isError) {
    return <>{children}</>;
  }
  if (user && mustSelect) {
    return <GateScreen label="Continuing setup…" />;
  }
  return <>{children}</>;
}

function GateScreen({ label }: { label: string }) {
  return (
    <div
      className="text-muted-foreground flex min-h-dvh w-full items-center justify-center gap-2 text-sm"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
      {label}
    </div>
  );
}
