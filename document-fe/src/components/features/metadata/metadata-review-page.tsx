"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type MetadataExtractionFilter,
  metadataExtractionsKeys,
  useMetadataExtractions,
} from "@/hooks/use-metadata-extractions";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";
import { AppPermission, userHasPermission } from "@/lib/permissions";
import { useSessionStore } from "@/stores/session-store";
import { Loader2, RefreshCw } from "lucide-react";

export function MetadataReviewPage() {
  const user = useSessionStore((s) => s.user);
  const canReprocess = userHasPermission(user, AppPermission.DocumentsReview);

  const [filter, setFilter] = React.useState<MetadataExtractionFilter>("all");
  const [page, setPage] = React.useState(1);
  const [perPage] = React.useState(25);
  const [maxConf, setMaxConf] = React.useState("70");

  const maxConfidenceNum =
    maxConf.trim() === "" ? undefined : Math.max(1, Math.min(99, Number(maxConf) || 70));

  const query = useMetadataExtractions({
    page,
    per_page: perPage,
    filter,
    max_confidence: filter === "low_confidence" ? maxConfidenceNum : undefined,
  });

  const qc = useQueryClient();

  const reprocess = useMutation({
    mutationFn: async (documentUuid: string) => {
      return http<{ queued: boolean }>(
        `/api/documents/${documentUuid}/metadata/reprocess`,
        { method: "POST" },
      );
    },
    onSuccess: () => {
      toast.success("Reprocess queued.");
      void qc.invalidateQueries({ queryKey: metadataExtractionsKeys.all });
    },
    onError: (e) => {
      toast.error(
        e instanceof ApiError ? e.message : "Could not queue reprocess.",
      );
    },
  });

  const meta = query.data?.meta;
  const items = query.data?.items ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          Document metadata
        </h1>
        <p className="text-muted-foreground text-sm">
          Review OCR/AI extractions, filter by confidence or failures, and open
          the underlying request. Admins can correct fields on the request
          document row.
        </p>
      </header>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2 sm:w-56">
          <Label htmlFor="metadata-filter">Show</Label>
          <Select
            value={filter}
            onValueChange={(v) => {
              setFilter(v as MetadataExtractionFilter);
              setPage(1);
            }}
          >
            <SelectTrigger id="metadata-filter" className="w-full sm:w-56">
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All (latest per document)</SelectItem>
              <SelectItem value="low_confidence">Low confidence</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {filter === "low_confidence" ? (
          <div className="space-y-2 sm:max-w-xs">
            <Label htmlFor="max-conf">Max confidence (0–100%)</Label>
            <Input
              id="max-conf"
              inputMode="numeric"
              value={maxConf}
              onChange={(e) => setMaxConf(e.target.value)}
            />
            <p className="text-muted-foreground text-[11px]">
              List rows where overall confidence is below this threshold
              (default 70). Matches server{" "}
              <code className="text-xs">DOCUMENT_AI_LOW_CONFIDENCE_THRESHOLD</code>.
            </p>
          </div>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Request</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Document</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Confidence</TableHead>
              <TableHead className="w-[1%] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground p-6">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" />
                    Loading…
                  </span>
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-muted-foreground p-6 text-center"
                >
                  No metadata rows match this filter.
                </TableCell>
              </TableRow>
            ) : (
              items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    {row.request_uuid && row.request_reference ? (
                      <Link
                        className="text-primary font-medium"
                        href={`/requests/${row.request_uuid}`}
                      >
                        {row.request_reference}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="max-w-[10rem] truncate">
                    {row.primary_applicant_name ?? "—"}
                  </TableCell>
                  <TableCell className="max-w-[12rem] truncate font-medium">
                    {row.document_name ?? "—"}
                  </TableCell>
                  <TableCell>
                    {row.document_type ? (
                      <code className="text-xs">{row.document_type}</code>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="bg-muted rounded px-2 py-0.5 text-xs">
                      {row.status}
                    </span>
                    {row.error_message ? (
                      <p
                        className="text-destructive mt-1 line-clamp-2 text-xs"
                        title={row.error_message}
                      >
                        {row.error_message}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm">
                    {row.overall_confidence != null
                      ? `${row.overall_confidence.toFixed(1)}%`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {canReprocess && row.document_uuid ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={reprocess.isPending}
                        onClick={() => reprocess.mutate(row.document_uuid!)}
                      >
                        {reprocess.isPending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <RefreshCw className="size-4" />
                        )}
                        Reprocess
                      </Button>
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta && meta.last_page > 1 ? (
        <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-sm">
          <p>
            Page {meta.current_page} of {meta.last_page} · {meta.total} total
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={meta.current_page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={meta.current_page >= meta.last_page}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
