"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  useMe,
  useOnboardingBusinessTypes,
  useSetBusinessTypeOnboarding,
} from "@/hooks/use-auth";
import { ApiError } from "@/lib/api/errors";
import { toUserMessage } from "@/lib/api/form-errors";

type Props = {
  appName: string;
};

/**
 * Required first-time industry selection (metadata only; same product for every vertical).
 * Backend stores `organizations.business_category_uuid` and `business_type`.
 * and scopes templates (and later categories) to the vertical.
 */
export function BusinessTypeOnboardingPage({ appName }: Props) {
  const router = useRouter();
  const [choice, setChoice] = React.useState<string | null>(null);
  const me = useMe();
  const businessTypes = useOnboardingBusinessTypes();
  const submit = useSetBusinessTypeOnboarding();

  React.useEffect(() => {
    const bt = me.data?.organization?.business_type;
    if (typeof bt === "string" && bt.length > 0) {
      router.replace("/dashboard");
      router.refresh();
    }
  }, [me.data, router]);

  async function onSubmit() {
    if (!choice) {
      return;
    }
    try {
      await submit.mutateAsync({ business_category_uuid: choice });
      toast.success("Your workspace is configured.");
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      if (
        e instanceof ApiError &&
        e.code === "business_type_already_set"
      ) {
        toast.success("Business type is already set. Opening your dashboard.");
        router.replace("/dashboard");
        router.refresh();
        return;
      }
      toast.error(toUserMessage(e));
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          What best describes your business?
        </h1>
        <p className="text-muted-foreground text-sm">
          We use this to show the right document templates and checklists in{" "}
          {appName}. You can&apos;t skip this step.
        </p>
      </div>

      <div className="space-y-2">
        <Label className="text-base font-medium">Select Business Type</Label>
        <p className="text-muted-foreground text-xs">
          Required. You need one selection before continuing.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-1">
        {(businessTypes.data?.items ?? []).map((opt) => {
          const selected = choice === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setChoice(opt.id)}
              className={cn(
                "flex w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors",
                "hover:bg-muted/50 focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                selected
                  ? "border-primary ring-primary/20 bg-primary/5 ring-1"
                  : "border-border",
              )}
            >
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="text-foreground block text-sm font-medium">
                  {opt.label}
                </span>
              </span>
              {selected ? (
                <CheckCircle2
                  className="text-primary size-5 shrink-0"
                  aria-hidden
                />
              ) : null}
            </button>
          );
        })}
      </div>
      {businessTypes.data?.items?.length === 0 ? (
        <p className="text-muted-foreground rounded-md border border-dashed p-3 text-sm">
          No business type has been configured by the platform team yet. Please
          ask a Super Admin to add business types in Documents &amp; Categories.
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button
          type="button"
          className="min-w-[9rem]"
          disabled={
            !choice || submit.isPending || (businessTypes.data?.items.length ?? 0) === 0
          }
          onClick={onSubmit}
        >
          {submit.isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Saving…
            </>
          ) : (
            "Continue"
          )}
        </Button>
      </div>
    </div>
  );
}
