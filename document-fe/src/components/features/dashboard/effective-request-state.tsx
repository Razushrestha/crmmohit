"use client";

import { RequestStateBadge } from "@/components/features/requests/request-state-badge";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DocumentRequest } from "@/lib/api/schemas/requests";

type Props = {
  request: DocumentRequest;
  className?: string;
};

/**
 * Overdue requests surface as "At risk" in line with the broker dashboard
 * mockups, while still reflecting the underlying workflow state in the data.
 */
export function EffectiveRequestState({ request, className }: Props) {
  if (request.is_overdue) {
    return (
      <span className={cn("inline-flex flex-wrap items-center gap-1.5", className)}>
        <RequestStateBadge state={request.state} />
        <Badge
          variant="outline"
          className="border-rose-500/50 bg-rose-500/10 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          <span className="bg-rose-500 mr-1.5 size-1.5 rounded-full" aria-hidden />
          At risk
        </Badge>
      </span>
    );
  }

  return <RequestStateBadge state={request.state} className={className} />;
}
