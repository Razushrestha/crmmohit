"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DocumentRequest, RequestStateValue } from "@/lib/api/schemas/requests";
import { REQUEST_STATES, toneClass } from "@/lib/requests/state";
import { cn } from "@/lib/utils";

type Props = { request: DocumentRequest };

// Canonical "happy path" order for the visual timeline.
const HAPPY_PATH: RequestStateValue[] = [
  "draft",
  "sent",
  "viewed",
  "in_progress",
  "awaiting_review",
  "completed",
];

export function RequestTimeline({ request }: Props) {
  const currentIndex = HAPPY_PATH.indexOf(request.state.value);
  const terminalBadState = (["rejected", "expired", "archived"] as const).includes(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    request.state.value as any,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Timeline</CardTitle>
        <CardDescription>Lifecycle of this request.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="space-y-4">
          {HAPPY_PATH.map((value, index) => {
            const meta = REQUEST_STATES.find((s) => s.value === value)!;
            const timestamp = timestampFor(value, request);
            const reached = currentIndex >= index && !terminalBadState;
            const isActive = request.state.value === value;
            return (
              <li key={value} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={cn(
                      "mt-0.5 flex size-5 items-center justify-center rounded-full border text-[10px]",
                      reached
                        ? toneClass(meta.tone)
                        : "bg-muted text-muted-foreground border-border",
                      isActive && "ring-2 ring-primary/30",
                    )}
                  >
                    {index + 1}
                  </span>
                  {index < HAPPY_PATH.length - 1 ? (
                    <span
                      aria-hidden
                      className={cn(
                        "w-px flex-1",
                        reached ? "bg-primary/30" : "bg-border",
                      )}
                    />
                  ) : null}
                </div>
                <div className="min-w-0 pb-4">
                  <p
                    className={cn(
                      "text-sm font-medium",
                      !reached && "text-muted-foreground",
                    )}
                  >
                    {meta.label}
                  </p>
                  <p className="text-muted-foreground text-xs">{meta.description}</p>
                  {timestamp ? (
                    <p className="text-muted-foreground mt-1 text-[11px]">
                      {formatDateTime(timestamp)}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}

          {terminalBadState ? (
            <li className="border-t pt-3 text-sm">
              <p className="font-medium">Closed as {request.state.label}</p>
              <p className="text-muted-foreground text-xs">
                This request ended outside the happy path.
              </p>
            </li>
          ) : null}
        </ol>
      </CardContent>
    </Card>
  );
}

function timestampFor(
  value: RequestStateValue,
  request: DocumentRequest,
): string | null {
  switch (value) {
    case "draft":
      return request.created_at;
    case "sent":
      return request.sent_at;
    case "viewed":
      return request.viewed_at;
    case "completed":
      return request.completed_at;
    default:
      return null;
  }
}

function formatDateTime(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
