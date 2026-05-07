"use client";

import Link from "next/link";
import { ArrowLeft, Edit2, Loader2 } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTemplate } from "@/hooks/use-templates";
import { ApiError } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/api/schemas/auth";

type Props = {
  uuid: string;
  user: AuthUser;
};

export function TemplateDetailPage({ uuid, user }: Props) {
  const { data: template, isLoading, isError, error } = useTemplate(uuid);
  const canEdit =
    user.roles.includes("admin") || user.roles.includes("broker");

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (isError || !template) {
    const message =
      error instanceof ApiError ? error.message : "Template not found.";
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load template</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href="/templates">
              <ArrowLeft aria-hidden />
              Back to templates
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              {template.name}
            </h1>
            {template.archived_at ? (
              <Badge variant="secondary">Archived</Badge>
            ) : (
              <Badge variant="outline">Active</Badge>
            )}
          </div>
          {template.description ? (
            <p className="text-muted-foreground text-sm">
              {template.description}
            </p>
          ) : null}
        </div>

        {canEdit ? (
          <Button asChild>
            <Link href={`/templates/${template.id}/edit`}>
              <Edit2 aria-hidden />
              Edit template
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle>Documents</CardTitle>
            <CardDescription>
              {template.documents?.length ?? 0} documents in this template.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {(template.documents ?? []).map((doc, index) => (
                <li
                  key={doc.id}
                  className="flex items-start gap-3 rounded-md border p-3"
                >
                  <span className="text-muted-foreground bg-muted flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{doc.name}</span>
                      {doc.is_required ? (
                        <Badge variant="outline" className="h-5 text-[10px]">
                          Required
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="h-5 text-[10px]">
                          Optional
                        </Badge>
                      )}
                      {doc.category ? (
                        <span className="text-muted-foreground text-xs">
                          {doc.category}
                        </span>
                      ) : null}
                    </div>
                    {doc.description ? (
                      <p className="text-muted-foreground mt-1 text-xs">
                        {doc.description}
                      </p>
                    ) : null}
                    <p className="text-muted-foreground mt-1 text-xs">
                      Max {doc.max_size_mb} MB ·{" "}
                      {doc.accepted_formats?.join(", ").toUpperCase() ?? "—"}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="flex items-center gap-3 text-muted-foreground">
      <Loader2 aria-hidden className="size-4 animate-spin" />
      <span>Loading template…</span>
      <Skeleton className="sr-only" />
    </div>
  );
}
