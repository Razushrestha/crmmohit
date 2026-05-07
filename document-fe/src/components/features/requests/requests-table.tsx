"use client";

import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { Inbox, PhoneCall, Plus } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";
import type { DocumentRequest } from "@/lib/api/schemas/requests";
import type { RequestsListResult } from "@/hooks/use-requests";

import { CircularProgress } from "@/components/features/dashboard/circular-progress";
import { ApplicantMessageIndicator } from "./applicant-message-indicator";
import { RequestStateBadge } from "./request-state-badge";

type Props = {
  query: UseQueryResult<RequestsListResult>;
  canCreate: boolean;
  canBulk?: boolean;
  selected?: ReadonlySet<string>;
  onToggle?: (requestUuid: string) => void;
};

export function RequestsTable({
  query,
  canCreate,
  canBulk = false,
  selected,
  onToggle,
}: Props) {
  const callClient = useMutation({
    mutationFn: (input: { phone: string; name: string }) =>
      http<{ placed: boolean }>("/api/clients/call", { method: "POST", body: input }),
  });

  if (query.isLoading) return <LoadingRows />;

  if (query.isError) {
    const message =
      query.error instanceof ApiError
        ? query.error.message
        : "We couldn't load requests. Try again.";
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load requests</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    );
  }

  const rows = query.data?.items ?? [];
  if (rows.length === 0) return <EmptyState canCreate={canCreate} />;

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {canBulk ? (
              <TableHead className="w-[40px]">
                <span className="sr-only">Select</span>
              </TableHead>
            ) : null}
            <TableHead className="w-[28%]">Applicant</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Template</TableHead>
            <TableHead>State</TableHead>
            <TableHead className="w-[20%]">Progress</TableHead>
            <TableHead>Due</TableHead>
            <TableHead className="sr-only">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((req) => (
            <TableRow key={req.id}>
              {canBulk && selected && onToggle ? (
                <TableCell
                  onClick={(e) => e.stopPropagation()}
                  className="align-middle"
                >
                  <Checkbox
                    checked={selected.has(req.id)}
                    onCheckedChange={() => onToggle(req.id)}
                    aria-label={`Select ${req.primary_applicant.name}`}
                  />
                </TableCell>
              ) : null}
              <TableCell>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      href={`/requests/${req.id}`}
                      className="font-medium hover:underline"
                    >
                      {req.primary_applicant.name}
                    </Link>
                    <ApplicantMessageIndicator
                      requestId={req.id}
                      count={req.applicant_message_count ?? 0}
                    />
                  </div>
                  {req.primary_applicant.email ? (
                    <p className="text-muted-foreground text-xs">
                      {req.primary_applicant.email}
                    </p>
                  ) : null}
                </div>
              </TableCell>
              <TableCell>
                {req.primary_applicant.phone ? (
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground text-sm">{req.primary_applicant.phone}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className={`h-7 w-7 ${callClient.isPending ? "text-blue-600" : "text-black hover:text-emerald-600"}`}
                      disabled={callClient.isPending}
                      onClick={() =>
                        callClient.mutate(
                          { phone: req.primary_applicant.phone ?? "", name: req.primary_applicant.name },
                          {
                            onSuccess: () => toast.success(`Calling ${req.primary_applicant.name}...`),
                            onError: (error) =>
                              toast.error(
                                error instanceof ApiError
                                  ? error.message
                                  : "Could not place system call.",
                              ),
                          },
                        )
                      }
                    >
                      <PhoneCall className="size-4" aria-hidden />
                    </Button>
                  </div>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-sm">
                {req.template_name ?? (
                  <span className="text-muted-foreground italic">Manual</span>
                )}
              </TableCell>
              <TableCell>
                <RequestStateBadge state={req.state} />
              </TableCell>
              <TableCell>
                <ProgressCell request={req} />
              </TableCell>
              <TableCell className="text-muted-foreground text-sm">
                {req.due_at ? formatDate(req.due_at) : "—"}
              </TableCell>
              <TableCell className="text-right">
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/requests/${req.id}`}>Open</Link>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const EMPTY_PROGRESS = {
  total: 0,
  submitted: 0,
  approved: 0,
  percent: 0,
  required_total: 0,
  required_approved: 0,
  required_percent: 0,
  missing_required: 0,
} as const;

function ProgressCell({ request }: { request: DocumentRequest }) {
  const progress = request.progress ?? EMPTY_PROGRESS;
  const total = Math.max(progress.total, 1);
  const submittedPct = Math.round((progress.submitted / total) * 100);
  const approvedPct = Math.round((progress.approved / total) * 100);

  return (
    <div className="flex items-start gap-4">
      <div className="flex flex-col items-center gap-1">
        <CircularProgress
          value={submittedPct}
          size={36}
          centerLabel={`${submittedPct}%`}
          aria-label={`Submitted ${progress.submitted} of ${progress.total}, ${submittedPct} percent`}
        />
        <p className="text-[11px] font-medium tabular-nums">
          {progress.submitted}/{progress.total}
        </p>
        <p className="text-muted-foreground text-[10px]">Submitted</p>
      </div>
      <div className="flex flex-col items-center gap-1">
        <CircularProgress
          value={approvedPct}
          size={36}
          centerLabel={`${approvedPct}%`}
          aria-label={`Approved ${progress.approved} of ${progress.total}, ${approvedPct} percent`}
        />
        <p className="text-[11px] font-medium tabular-nums">
          {progress.approved}/{progress.total}
        </p>
        <p className="text-muted-foreground text-[10px]">Approved</p>
      </div>
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="rounded-md border p-4 space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-full max-w-xs" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ canCreate }: { canCreate: boolean }) {
  return (
    <div className="rounded-md border border-dashed p-10 text-center">
      <div className="bg-muted mx-auto flex size-10 items-center justify-center rounded-full">
        <Inbox aria-hidden className="text-muted-foreground size-5" />
      </div>
      <h2 className="mt-3 text-base font-medium">No requests yet</h2>
      <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
        Requests track the documents you&apos;re collecting from applicants. Create
        one from a template or manually.
      </p>
      {canCreate ? (
        <Button asChild className="mt-4">
          <Link href="/requests/new">
            <Plus aria-hidden />
            Create your first request
          </Link>
        </Button>
      ) : null}
    </div>
  );
}

function formatDate(iso: string) {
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
