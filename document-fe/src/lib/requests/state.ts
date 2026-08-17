import type { RequestState, RequestStateValue } from "@/lib/api/schemas/requests";

/**
 * Lifecycle metadata for the request state machine.
 *
 * Mirrors `app/States/RequestStates/*` on the backend. The order here is the
 * canonical forward progression applicants follow — the timeline component
 * renders from this ordering, with terminal states shown as branches.
 */
export const REQUEST_STATES: ReadonlyArray<{
  value: RequestStateValue;
  label: string;
  description: string;
  tone: "muted" | "info" | "progress" | "warning" | "success" | "danger";
  isTerminal: boolean;
}> = [
  {
    value: "draft",
    label: "Draft",
    description: "Assembling — not yet sent to the applicant.",
    tone: "muted",
    isTerminal: false,
  },
  {
    value: "sent",
    label: "Sent",
    description: "Invitation delivered to the applicant.",
    tone: "info",
    isTerminal: false,
  },
  {
    value: "viewed",
    label: "Viewed",
    description: "Applicant has opened the request.",
    tone: "info",
    isTerminal: false,
  },
  {
    value: "in_progress",
    label: "In progress",
    description: "Applicant is uploading documents.",
    tone: "progress",
    isTerminal: false,
  },
  {
    value: "awaiting_review",
    label: "Awaiting review",
    description: "All required documents submitted — broker to review.",
    tone: "warning",
    isTerminal: false,
  },
  {
    value: "completed",
    label: "Completed",
    description: "All documents approved.",
    tone: "success",
    isTerminal: true,
  },
  {
    value: "rejected",
    label: "Rejected",
    description: "Request rejected and closed.",
    tone: "danger",
    isTerminal: true,
  },
  {
    value: "expired",
    label: "Expired",
    description: "Due date passed before completion.",
    tone: "danger",
    isTerminal: true,
  },
  {
    value: "archived",
    label: "Archived",
    description: "Closed and hidden from the default view.",
    tone: "muted",
    isTerminal: true,
  },
];

export const REQUEST_STATE_BY_VALUE: Record<
  RequestStateValue,
  (typeof REQUEST_STATES)[number]
> = REQUEST_STATES.reduce(
  (acc, s) => {
    acc[s.value] = s;
    return acc;
  },
  {} as Record<RequestStateValue, (typeof REQUEST_STATES)[number]>,
);

/**
 * Legal manual transitions a broker or admin may perform from the UI.
 * Keep this in sync with `App\States\RequestStates\*::allowedTransitions()`.
 */
export const ALLOWED_TRANSITIONS: Record<
  RequestStateValue,
  RequestStateValue[]
> = {
  draft: ["sent", "archived"],
  sent: ["viewed", "expired", "archived"],
  viewed: ["in_progress", "expired", "archived"],
  in_progress: ["awaiting_review", "expired", "archived"],
  awaiting_review: ["completed", "in_progress", "rejected", "expired", "archived"],
  completed: ["in_progress", "archived"],
  rejected: ["in_progress", "archived"],
  expired: ["archived"],
  archived: ["draft"],
};

export function toneClass(tone: (typeof REQUEST_STATES)[number]["tone"]) {
  switch (tone) {
    case "success":
      return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
    case "warning":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30";
    case "danger":
      return "bg-destructive/10 text-destructive border-destructive/30";
    case "info":
      return "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30";
    case "progress":
      return "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

export function resolveTone(state: RequestState) {
  const entry = REQUEST_STATE_BY_VALUE[state.value];
  return entry?.tone ?? "muted";
}
