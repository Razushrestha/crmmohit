"use client";

import * as React from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MailQuestion,
  PartyPopper,
  Sparkles,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CircularProgress } from "@/components/features/dashboard/circular-progress";
import { ApiError } from "@/lib/api/errors";
import type { PortalRequest } from "@/lib/api/schemas/portal";
import { usePortalRequest } from "@/hooks/use-portal-request";
import { usePortalToken } from "@/hooks/use-portal-token";

import { PortalAccessGateway } from "./portal-access-gateway";
import { PortalApplicantMessage } from "./portal-applicant-message";
import { PortalDocumentList } from "./portal-document-list";

type Props = { requestUuid: string };

/**
 * Root applicant portal page.
 *
 * State machine:
 *   token loading → spinner
 *   token missing → expired-link screen (no API call)
 *   token ready   → fetch request → render checklist (or completion screen
 *                                   when the broker has closed the request)
 */
export function PortalPage({ requestUuid }: Props) {
  const tokenState = usePortalToken(requestUuid);
  const query = usePortalRequest(requestUuid, tokenState.token);

  if (tokenState.status === "loading") {
    return <CenteredSpinner label="Opening your secure link…" />;
  }

  if (tokenState.status === "missing") {
    return <ExpiredLinkCard />;
  }

  if (query.isLoading) {
    return <CenteredSpinner label="Loading your documents…" />;
  }

  if (query.isError || !query.data) {
    const err = query.error;
    const message =
      err instanceof ApiError
        ? err.message
        : err instanceof Error
          ? err.message
          : "We couldn't load your documents. Please try again later.";
    const isAuth =
      err instanceof ApiError && err.status === 401 ? true : false;
    return isAuth ? (
      <ExpiredLinkCard />
    ) : (
      <Alert variant="destructive">
        <AlertTitle>Something went wrong</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    );
  }

  const request = query.data;
  const isTerminal = request.state.is_terminal;
  const isCompleted = request.state.value === "completed";
  const accessLocked = !request.portal.unlocked;
  const submissionBlockedAfterDue =
    request.portal.document_actions_blocked_by_due_date === true &&
    !request.portal.is_staff_preview;

  return (
    <div className="space-y-6">
      {request.portal.is_staff_preview ? (
        <Alert>
          <AlertTitle>Broker preview</AlertTitle>
          <AlertDescription>
            You are viewing the client portal in read-only mode. Verifying
            identity and uploading documents is only available to the
            applicant using their own link.
          </AlertDescription>
        </Alert>
      ) : null}
      {submissionBlockedAfterDue ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden />
          <AlertTitle>Past due date</AlertTitle>
          <AlertDescription>
            Your broker has closed uploads after the deadline for this request. Contact them if you
            still need to submit documents.
          </AlertDescription>
        </Alert>
      ) : null}
      <PortalHeader request={request} accessLocked={accessLocked} />

      {isCompleted ? (
        <CompletedState request={request} />
      ) : isTerminal ? (
        <ClosedState request={request} />
      ) : accessLocked ? (
        <PortalAccessGateway
          requestUuid={requestUuid}
          token={tokenState.token}
          request={request}
        />
      ) : (
        <>
          <PortalDocumentList
            requestUuid={requestUuid}
            documents={request.documents ?? []}
            token={tokenState.token}
            readOnly={request.portal.is_staff_preview}
            submissionBlockedAfterDue={submissionBlockedAfterDue}
          />
          {request.portal.is_staff_preview ? null : (
            <PortalApplicantMessage
              requestUuid={requestUuid}
              token={tokenState.token}
              comments={request.comments ?? []}
            />
          )}
        </>
      )}
    </div>
  );
}

function PortalHeader({
  request,
  accessLocked = false,
}: {
  request: PortalRequest;
  accessLocked?: boolean;
}) {
  const progress = request.progress;
  const total = progress?.total ?? 0;
  const submittedPct =
    total > 0 && progress
      ? Math.round((progress.submitted / total) * 100)
      : 0;
  const approvedPct =
    total > 0 && progress
      ? Math.round((progress.approved / total) * 100)
      : 0;
  const remaining = progress && total > 0 ? total - progress.approved : null;

  return (
    <Card className="overflow-hidden border-brand-200/60 bg-gradient-to-br from-violet-50/70 via-white to-sky-50/70 shadow-[0_18px_48px_rgba(99,102,241,0.14)] backdrop-blur">
      <CardHeader className="gap-2">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          {request.organization_name ?? "Document request"}
        </p>
        <CardTitle className="text-xl">
          Hi {request.primary_applicant_name.split(" ")[0]}, we need a few
          documents from you
        </CardTitle>
        <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {request.template_name
            ? `Checklist: ${request.template_name}.`
            : "Please provide the following documents to move forward."}{" "}
          {request.due_at ? (
            <span className="inline-flex items-center gap-1 rounded-full border bg-white/70 px-2 py-0.5 text-xs text-slate-700">
              <CalendarClock className="size-3.5" aria-hidden />
              Due by <strong>{formatDate(request.due_at)}</strong>
            </span>
          ) : null}
        </p>
      </CardHeader>
      {accessLocked ? (
        <CardContent>
          <p className="text-muted-foreground text-sm">
            To view your checklist, see broker feedback, and upload files, we
            first need to confirm it&apos;s you and record your agreement to
            our terms. Complete the steps below.
          </p>
        </CardContent>
      ) : progress && total > 0 ? (
        <CardContent className="space-y-3 pt-5">
          <div className="flex flex-wrap items-start gap-6">
            <div className="flex flex-col items-center gap-1">
              <CircularProgress
                value={submittedPct}
                size={56}
                centerLabel={`${submittedPct}%`}
                aria-label={`Submitted ${progress.submitted} of ${progress.total}, ${submittedPct} percent`}
              />
              <p className="text-base font-semibold tabular-nums">
                {progress.submitted}/{progress.total}
              </p>
              <p className="text-muted-foreground text-xs">Submitted</p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <CircularProgress
                value={approvedPct}
                size={56}
                centerLabel={`${approvedPct}%`}
                aria-label={`Approved ${progress.approved} of ${progress.total}, ${approvedPct} percent`}
              />
              <p className="text-base font-semibold tabular-nums">
                {progress.approved}/{progress.total}
              </p>
              <p className="text-muted-foreground text-xs">Approved</p>
            </div>
            <div className="border-brand-200/60 bg-brand-50/40 min-w-[180px] rounded-2xl border px-3 py-2 text-xs text-slate-700">
              <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                <Sparkles className="size-3.5" aria-hidden />
                Progress snapshot
              </p>
              <p className="mt-1 leading-relaxed">
                We only need what appears below. You can upload now and return
                later anytime.
              </p>
            </div>
          </div>
          <p className="text-muted-foreground text-xs">
            {remaining !== null && remaining > 0
              ? `${remaining} document${remaining === 1 ? "" : "s"} to go`
              : "All requested documents are approved."}
          </p>
        </CardContent>
      ) : null}
    </Card>
  );
}

function CompletedState({ request }: { request: PortalRequest }) {
  return (
    <Card className="border-emerald-200/70 from-emerald-50/70 via-white to-sky-50/70 bg-gradient-to-br shadow-[0_18px_48px_rgba(16,185,129,0.18)] backdrop-blur">
      <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
        <div className="flex size-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-500/15 shadow-sm">
          <PartyPopper
            aria-hidden
            className="size-6 text-emerald-600 dark:text-emerald-400"
          />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">All done — thank you!</h2>
          <p className="text-muted-foreground text-sm">
            Your broker has received and approved every document.
            {request.completed_at
              ? ` Completed on ${formatDate(request.completed_at)}.`
              : ""}
          </p>
        </div>
        {request.documents && request.documents.length > 0 ? (
          <div className="mt-2 w-full max-w-md space-y-2 text-left">
            {request.documents.map((d) => (
              <div
                key={d.id}
                className="flex items-center gap-2 rounded-md border border-emerald-200/70 bg-gradient-to-r from-emerald-100/50 to-white px-3 py-2 text-sm"
              >
                <CheckCircle2
                  aria-hidden
                  className="size-4 text-emerald-600"
                />
                <span className="flex-1 truncate">{d.name}</span>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ClosedState({ request }: { request: PortalRequest }) {
  return (
    <Alert>
      <AlertCircle />
      <AlertTitle>This request is closed</AlertTitle>
      <AlertDescription>
        The request is currently marked as <strong>{request.state.label}</strong>
        . If you need to make changes, please contact your broker.
      </AlertDescription>
    </Alert>
  );
}

function ExpiredLinkCard() {
  return (
    <Card className="border-white/70 bg-white/80 shadow-[0_16px_44px_rgba(2,6,23,0.08)] backdrop-blur">
      <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
        <div className="bg-muted flex size-12 items-center justify-center rounded-full">
          <MailQuestion aria-hidden className="size-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">This link has expired</h2>
          <p className="text-muted-foreground max-w-md text-sm">
            Your secure link is missing or no longer valid. Please reply to the
            original email and ask your broker to send a fresh link.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function CenteredSpinner({ label }: { label: string }) {
  return (
    <div className="text-muted-foreground flex items-center justify-center gap-2 py-16 text-sm">
      <Loader2 aria-hidden className="size-4 animate-spin" />
      {label}
    </div>
  );
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
