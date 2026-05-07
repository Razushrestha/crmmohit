"use client";

import * as React from "react";
import { Loader2, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useRolePermissionMatrix,
  useUpdateRolePermissionMatrix,
} from "@/hooks/use-role-permissions";
import { ApiError } from "@/lib/api/errors";
import type {
  EditableRole,
  PermissionKey,
} from "@/lib/api/schemas/role-permissions";

const ROLES = [
  {
    name: "Admin",
    id: "admin" as const,
    summary: "Full organisation access — settings, team, templates, and all requests.",
    access: [
      "Organisation settings & brand",
      "User invites & role assignment",
      "All document requests and audit log",
    ],
  },
  {
    name: "Broker",
    id: "broker" as const,
    summary: "Day-to-day pipeline — create requests, review documents, and work with clients.",
    access: [
      "Create and update requests (assigned / org pool)",
      "Document review and client messaging",
      "Clients, templates, documents (per policy)",
    ],
  },
  {
    name: "Operations",
    id: "operations" as const,
    summary: "Read-heavy role for processing work without full admin powers.",
    access: [
      "View and update requests where policy allows",
      "Documents and metadata (no org settings by default)",
      "See audit for compliance",
    ],
  },
] as const;

const PERMISSION_GROUPS: { label: string; keys: PermissionKey[] }[] = [
  { label: "Organisation", keys: ["organizations.view", "organizations.manage"] },
  { label: "Team", keys: ["users.view", "users.manage"] },
  {
    label: "Requests & documents",
    keys: [
      "requests.view",
      "requests.create",
      "requests.update",
      "requests.review",
      "documents.view",
      "documents.upload",
      "documents.review",
      "documents.delete",
    ],
  },
  { label: "Audit", keys: ["audit.view"] },
  { label: "Recycle bin", keys: ["recycle_bin.view", "recycle_bin.purge"] },
];

const PERMISSION_DETAILS: Record<
  PermissionKey,
  { label: string; description: string; area: string }
> = {
  "organizations.view": {
    label: "Organization · View",
    description: "Read organization profile and settings pages.",
    area: "Organization",
  },
  "organizations.manage": {
    label: "Organization · Manage",
    description: "Update organization settings, branding, and integrations.",
    area: "Organization",
  },
  "users.view": {
    label: "Team · View",
    description: "Read team members and role assignments.",
    area: "Team",
  },
  "users.manage": {
    label: "Team · Manage",
    description: "Invite, update, and remove team members.",
    area: "Team",
  },
  "requests.view": {
    label: "Requests · View",
    description: "Open and list request records.",
    area: "Requests",
  },
  "requests.create": {
    label: "Requests · Create",
    description: "Create new requests and issue invitations.",
    area: "Requests",
  },
  "requests.update": {
    label: "Requests · Update",
    description: "Edit request details and activity.",
    area: "Requests",
  },
  "requests.review": {
    label: "Requests · Review",
    description: "Approve/reject documents in review workflow.",
    area: "Requests",
  },
  "documents.view": {
    label: "Documents · View",
    description: "Access document list, metadata, and previews.",
    area: "Documents",
  },
  "documents.upload": {
    label: "Documents · Upload",
    description: "Upload document files and replacements.",
    area: "Documents",
  },
  "documents.review": {
    label: "Documents · Review",
    description: "Run review actions and mark outcomes.",
    area: "Documents",
  },
  "documents.delete": {
    label: "Documents · Remove uploads",
    description: "Delete stored applicant files from checklist items (admin-level).",
    area: "Documents",
  },
  "audit.view": {
    label: "Audit · View",
    description: "View immutable tenant audit events.",
    area: "Audit",
  },
  "recycle_bin.view": {
    label: "Recycle Bin · View",
    description: "View archived templates and requests.",
    area: "Recycle bin",
  },
  "recycle_bin.purge": {
    label: "Recycle Bin · Purge",
    description: "Permanently delete archived data.",
    area: "Recycle bin",
  },
};

export function RolesPermissionsContent() {
  const matrixQuery = useRolePermissionMatrix();
  const updateMatrix = useUpdateRolePermissionMatrix();
  const [draftOverride, setDraftOverride] = React.useState<Record<
    EditableRole,
    PermissionKey[]
  > | null>(null);
  const emptyDraft = React.useMemo(
    () => ({
      admin: [],
      broker: [],
      operations: [],
    }),
    [],
  );
  const draft = draftOverride ?? matrixQuery.data?.roles ?? emptyDraft;

  const permissions = matrixQuery.data?.permissions ?? [];
  const isLoading = matrixQuery.isLoading;
  const saveDisabled =
    updateMatrix.isPending ||
    !matrixQuery.data ||
    draftOverride === null ||
    JSON.stringify(sortMatrix(draft)) ===
      JSON.stringify(sortMatrix(matrixQuery.data.roles));

  const togglePermission = React.useCallback(
    (role: EditableRole, permission: PermissionKey) => {
      const base = draft;
      const has = base[role].includes(permission);
      const next = has
        ? base[role].filter((p) => p !== permission)
        : [...base[role], permission];
      setDraftOverride({ ...base, [role]: next });
    },
    [draft],
  );

  const save = React.useCallback(() => {
    updateMatrix.mutate(
      { roles: draft },
      {
        onSuccess: () => {
          setDraftOverride(null);
          toast.success("Role permissions updated.");
        },
        onError: (error) => {
          toast.error(
            error instanceof ApiError
              ? error.message
              : "Could not update role permissions.",
          );
        },
      },
    );
  }, [draft, updateMatrix]);

  const reset = React.useCallback(() => {
    setDraftOverride(null);
  }, []);

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground text-sm">
        Edit how Admin, Broker, and Operations roles behave for your workspace.
        Changes are enforced by the API. Manage who has which role from{" "}
        <a
          className="text-primary font-medium underline"
          href="/settings/billing-team"
        >
          Billing &amp; team management
        </a>
        .
      </p>

      <div className="grid gap-4 md:grid-cols-3">
        {ROLES.map((r) => (
          <Card key={r.id} className="flex flex-col">
            <CardHeader className="space-y-1.5">
              <CardTitle className="text-base">{r.name}</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                {r.summary}
              </CardDescription>
            </CardHeader>
            <CardContent className="mt-auto space-y-2 text-xs">
              <Separator />
              <ul className="text-muted-foreground list-inside list-disc space-y-1.5">
                {r.access.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Permission matrix (editable)</CardTitle>
          <CardDescription>
            Toggle access per role, then save changes. Admin must keep team
            management permissions to avoid lockout.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {PERMISSION_GROUPS.map((g) => (
                <div key={g.label} className="flex items-center gap-1.5">
                  <span className="text-muted-foreground text-xs font-medium">
                    {g.label}:
                  </span>
                  {g.keys.map((k) => (
                    <Badge
                      key={k}
                      variant="secondary"
                      className="font-mono text-[10px] font-normal"
                    >
                      {k}
                    </Badge>
                  ))}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={reset}
                disabled={isLoading || updateMatrix.isPending}
              >
                <RotateCcw className="size-4" aria-hidden />
                Reset
              </Button>
              <Button size="sm" onClick={save} disabled={saveDisabled}>
                {updateMatrix.isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Save className="size-4" aria-hidden />
                )}
                Save changes
              </Button>
            </div>
          </div>
          {matrixQuery.isError ? (
            <p className="text-destructive mb-4 text-sm">
              {matrixQuery.error instanceof ApiError
                ? matrixQuery.error.message
                : "Failed to load role permissions."}
            </p>
          ) : null}
          <div className="border-border overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[38%]">Permission</TableHead>
                  <TableHead className="w-[16%] text-center">Admin</TableHead>
                  <TableHead className="w-[16%] text-center">Broker</TableHead>
                  <TableHead className="w-[16%] text-center">Operations</TableHead>
                  <TableHead>Scope</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {permissions.map((permission) => {
                  const meta = PERMISSION_DETAILS[permission];
                  return (
                    <TableRow key={permission}>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="text-sm font-medium">{meta?.label ?? permission}</p>
                          <p className="text-muted-foreground text-xs">
                            {meta?.description ?? "Permission control"}
                          </p>
                          <Badge
                            variant="outline"
                            className="font-mono text-[10px] font-normal"
                          >
                            {permission}
                          </Badge>
                        </div>
                      </TableCell>
                      {(["admin", "broker", "operations"] as const).map((role) => {
                        const checked = draft[role].includes(permission);
                        return (
                          <TableCell key={`${permission}-${role}`} className="text-center">
                            <label className="inline-flex cursor-pointer items-center justify-center">
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() => togglePermission(role, permission)}
                                disabled={isLoading || updateMatrix.isPending}
                                aria-label={`${role} ${permission}`}
                              />
                              <span className="sr-only">
                                {role} {permission}
                              </span>
                            </label>
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-muted-foreground text-xs">
                        {meta?.area ?? "General"}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground text-sm">
                      Loading permission matrix…
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function sortMatrix(matrix: Record<EditableRole, PermissionKey[]>): Record<EditableRole, PermissionKey[]> {
  return {
    admin: [...matrix.admin].sort(),
    broker: [...matrix.broker].sort(),
    operations: [...matrix.operations].sort(),
  };
}
