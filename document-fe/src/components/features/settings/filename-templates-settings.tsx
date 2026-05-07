"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";

type TemplateRow = {
  document_type: string;
  template: string;
  is_active: boolean;
  scope: "admin" | "organization_default";
};

const KEYS = ["filename-templates"] as const;

export function FilenameTemplatesSettings() {
  const qc = useQueryClient();
  const [documentType, setDocumentType] = React.useState("");
  const [template, setTemplate] = React.useState("");

  const list = useQuery({
    queryKey: KEYS,
    queryFn: () => http<TemplateRow[]>("/api/document-metadata/filename-templates"),
  });

  const save = useMutation({
    mutationFn: async () => {
      const dt = documentType.trim();
      const tpl = template.trim();
      if (!dt || !tpl) {
        throw new Error("Document type and template are required.");
      }
      return http<TemplateRow & { document_type: string }>(
        "/api/document-metadata/filename-templates",
        {
          method: "PUT",
          body: { document_type: dt, template: tpl, is_active: true },
        },
      );
    },
    onSuccess: () => {
      toast.success("Filename template saved.");
      setDocumentType("");
      setTemplate("");
      void qc.invalidateQueries({ queryKey: KEYS });
    },
    onError: (e) => {
      toast.error(
        e instanceof ApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Could not save template.",
      );
    },
  });

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Download filename templates</CardTitle>
          <CardDescription>
            Override how files are named when a broker downloads an approved
            document. Your personal overrides apply only to you; org defaults
            (if any) are shown for reference.
            Placeholders:{" "}
            <code className="text-xs">
              {"{full_name} {first_name} {today} {year} {expiry_date} {employer}"}
            </code>
            . The file will be stored as a single slug with{" "}
            <code className="text-xs">.pdf</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="doc-type">Document type key</Label>
              <Input
                id="doc-type"
                placeholder="e.g. drivers_license, payslip"
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="tpl">Template</Label>
              <Input
                id="tpl"
                placeholder="e.g. DL_{full_name}_{today}"
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
              />
            </div>
          </div>
          <Button
            type="button"
            onClick={() => save.mutate()}
            disabled={save.isPending}
          >
            {save.isPending ? "Saving…" : "Save override"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Current templates</CardTitle>
          <CardDescription>
            Fetched for your organization and your admin overrides.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <p className="text-muted-foreground text-sm">Loading…</p>
          ) : list.isError ? (
            <p className="text-destructive text-sm">
              {list.error instanceof Error
                ? list.error.message
                : "Could not load templates."}
            </p>
          ) : (list.data?.length ?? 0) === 0 ? (
            <p className="text-muted-foreground text-sm">
              No custom templates yet. Add one above.
            </p>
          ) : (
            <ul className="divide-y rounded-md border">
              {list.data?.map((row) => (
                <li
                  key={`${row.scope}-${row.document_type}`}
                  className="flex flex-col gap-1 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-mono text-sm font-medium">
                      {row.document_type}
                    </p>
                    <p className="text-muted-foreground break-all text-xs">
                      {row.template}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge
                      variant={row.is_active ? "default" : "secondary"}
                      className="text-[10px]"
                    >
                      {row.is_active ? "active" : "inactive"}
                    </Badge>
                    <Badge variant="outline" className="text-[10px] font-normal">
                      {row.scope === "admin" ? "Your override" : "Org default"}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
