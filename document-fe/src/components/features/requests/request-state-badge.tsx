"use client";

import { cn } from "@/lib/utils";
import type { RequestState } from "@/lib/api/schemas/requests";
import { REQUEST_STATE_BY_VALUE, toneClass } from "@/lib/requests/state";

type Props = {
  state: RequestState;
  className?: string;
};

/**
 * Visual pill representing a request's current lifecycle state. The label and
 * color come from the backend but we fall back to the canonical client-side
 * catalogue in `lib/requests/state.ts` if the backend drops the field.
 */
export function RequestStateBadge({ state, className }: Props) {
  const entry = REQUEST_STATE_BY_VALUE[state.value];
  const tone = entry?.tone ?? "muted";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        toneClass(tone),
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          tone === "success" && "bg-emerald-500",
          tone === "warning" && "bg-amber-500",
          tone === "danger" && "bg-destructive",
          tone === "info" && "bg-sky-500",
          tone === "progress" && "bg-violet-500",
          tone === "muted" && "bg-muted-foreground/60",
        )}
      />
      {state.label}
    </span>
  );
}
