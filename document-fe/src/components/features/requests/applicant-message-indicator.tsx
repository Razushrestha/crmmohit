"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type Props = {
  requestId: string;
  count: number;
  /** If set, icon is a link (e.g. to activity section on the request). */
  link?: boolean;
};

/**
 * Shown on request lists when the applicant has left at least one message
 * from the portal (`kind=portal` comment).
 */
export function ApplicantMessageIndicator({
  requestId,
  count,
  link = true,
}: Props) {
  if (count <= 0) return null;

  const label =
    count === 1
      ? "Applicant left a message — open the request to read it in Activity."
      : `Applicant left ${count} messages — open the request to read them in Activity.`;

  const href = `/requests/${requestId}#request-activity`;
  const inner = (
    <span className="text-primary inline-flex shrink-0 items-center gap-0.5">
      <MessageCircle
        className="size-4"
        strokeWidth={2.25}
        aria-hidden
      />
      {count > 1 ? (
        <span className="text-[10px] font-semibold tabular-nums">{count}</span>
      ) : null}
    </span>
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {link ? (
          <Link
            href={href}
            className="inline-flex rounded-sm ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label={label}
            onClick={(e) => e.stopPropagation()}
          >
            {inner}
          </Link>
        ) : (
          <span className="inline-flex" aria-label={label}>
            {inner}
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <p className="text-xs">{label}</p>
      </TooltipContent>
    </Tooltip>
  );
}
