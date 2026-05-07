"use client";

import * as React from "react";
import Link from "next/link";
import { Archive, Copy, Edit2, FileStack, Loader2, MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { UseQueryResult } from "@tanstack/react-query";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useArchiveTemplate, useDeleteTemplate, useDuplicateTemplate } from "@/hooks/use-templates";
import type { Template } from "@/lib/api/schemas/templates";
import { ApiError } from "@/lib/api/errors";

type Props = {
  query: UseQueryResult<Template[]>;
  canEdit: boolean;
  emptyCanCreate: boolean;
};

export function TemplatesTable({ query, canEdit, emptyCanCreate }: Props) {
  const archive = useArchiveTemplate();
  const duplicate = useDuplicateTemplate();
  const remove = useDeleteTemplate();

  if (query.isLoading) {
    return <TableSkeleton />;
  }

  if (query.isError) {
    const message =
      query.error instanceof ApiError
        ? query.error.message
        : "Something went wrong loading templates.";
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load templates</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    );
  }

  const templates = query.data ?? [];

  if (templates.length === 0) {
    return <EmptyState canCreate={emptyCanCreate} />;
  }

  const onArchive = (template: Template) => {
    if (!canEdit) return;
    archive.mutate(template.id, {
      onSuccess: () => toast.success(`Archived “${template.name}”`),
      onError: (err) =>
        toast.error(
          err instanceof ApiError
            ? err.message
            : `Could not archive “${template.name}”`,
        ),
    });
  };

  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead className="hidden sm:table-cell">Documents</TableHead>
            <TableHead className="hidden lg:table-cell">Used</TableHead>
            <TableHead className="hidden md:table-cell">Status</TableHead>
            <TableHead className="w-12 text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {templates.map((template) => (
            <TableRow key={template.id}>
              <TableCell>
                <Link
                  href={`/templates/${template.id}`}
                  className="text-foreground hover:underline"
                >
                  <span className="font-medium">{template.name}</span>
                </Link>
                {template.description ? (
                  <p className="text-muted-foreground mt-0.5 line-clamp-1 text-xs">
                    {template.description}
                  </p>
                ) : null}
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                {template.documents?.length ?? "—"}
              </TableCell>
              <TableCell className="hidden lg:table-cell text-muted-foreground">
                {template.usage_count ?? 0}
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {template.archived_at ? (
                  <Badge variant="secondary">Archived</Badge>
                ) : (
                  <Badge variant="outline">Active</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Actions for ${template.name}`}
                    >
                      <MoreHorizontal aria-hidden className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <Link href={`/templates/${template.id}`}>
                        <FileStack aria-hidden />
                        View
                      </Link>
                    </DropdownMenuItem>
                    {canEdit ? (
                      <>
                        <DropdownMenuItem asChild>
                          <Link href={`/templates/${template.id}/edit`}>
                            <Edit2 aria-hidden />
                            Edit
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            duplicate.mutate(template.id, {
                              onSuccess: (copied) => toast.success(`Duplicated as “${copied.name}”`),
                              onError: (err) =>
                                toast.error(
                                  err instanceof ApiError ? err.message : "Could not duplicate template",
                                ),
                            })
                          }
                          disabled={duplicate.isPending}
                        >
                          <Copy aria-hidden />
                          Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => onArchive(template)}
                          disabled={Boolean(template.archived_at) || archive.isPending}
                          variant="destructive"
                        >
                          {archive.isPending && archive.variables === template.id ? (
                            <Loader2 aria-hidden className="animate-spin" />
                          ) : (
                            <Archive aria-hidden />
                          )}
                          Archive
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            remove.mutate(template.id, {
                              onSuccess: () => toast.success(`Deleted “${template.name}”`),
                              onError: (err) =>
                                toast.error(
                                  err instanceof ApiError ? err.message : "Could not delete template",
                                ),
                            })
                          }
                          disabled={remove.isPending}
                          variant="destructive"
                        >
                          <Trash2 aria-hidden />
                          Delete
                        </DropdownMenuItem>
                      </>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead className="hidden sm:table-cell">Documents</TableHead>
            <TableHead className="hidden lg:table-cell">Used</TableHead>
            <TableHead className="hidden md:table-cell">Status</TableHead>
            <TableHead className="w-12" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 4 }).map((_, row) => (
            <TableRow key={row}>
              <TableCell>
                <Skeleton className="h-4 w-40" />
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                <Skeleton className="h-4 w-8" />
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <Skeleton className="h-4 w-16" />
              </TableCell>
              <TableCell />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function EmptyState({ canCreate }: { canCreate: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed p-10 text-center">
      <FileStack aria-hidden className="text-muted-foreground size-10" />
      <div className="space-y-1">
        <h2 className="text-base font-medium">No templates yet</h2>
        <p className="text-muted-foreground text-sm">
          Create a template once and reuse it every time you send a request.
        </p>
      </div>
      {canCreate ? (
        <Button asChild>
          <Link href="/templates/new">Create your first template</Link>
        </Button>
      ) : null}
    </div>
  );
}
