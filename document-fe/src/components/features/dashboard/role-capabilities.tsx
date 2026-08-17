import * as React from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AuthUser } from "@/lib/api/schemas/auth";

/**
 * Role → capability descriptions. Mirrors the permission matrix in the
 * backend `RolesAndPermissionsSeeder` without leaking raw permission
 * strings to end users.
 */
const CAPABILITIES: Record<
  string,
  { title: string; items: readonly string[] }
> = {
  admin: {
    title: "Full organisation access",
    items: [
      "Invite and manage internal users",
      "Configure templates, retention, and reminders",
      "Approve and review documents",
      "View the immutable audit trail",
    ],
  },
  broker: {
    title: "Client + request operations",
    items: [
      "Create and send document requests",
      "Review uploads and leave comments",
      "Monitor client progress",
      "Read audit history on owned records",
    ],
  },
  operations: {
    title: "Request support and monitoring",
    items: [
      "Follow up on in-flight requests",
      "Update request status where permitted",
      "Read-only document access",
      "Read audit history",
    ],
  },
  primary_applicant: {
    title: "Client portal only",
    items: [
      "Upload documents to your request",
      "Comment back to your broker",
      "Track completion progress",
    ],
  },
  secondary_applicant: {
    title: "Co-borrower portal",
    items: [
      "Upload documents tied to shared applications",
      "Track own submission progress",
    ],
  },
};

type Props = { user: AuthUser };

export function RoleCapabilities({ user }: Props) {
  const role = user.roles[0] ?? "member";
  const data = CAPABILITIES[role] ?? {
    title: "Signed in",
    items: ["Access is limited to your assigned permissions."],
  };

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div className="flex items-center gap-2">
          <span className="bg-violet-gradient flex size-8 items-center justify-center rounded-xl text-white shadow-[0_8px_18px_rgba(99,102,241,0.3)]">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          <div>
            <CardTitle className="text-base">What you can do</CardTitle>
            <CardDescription>Based on your assigned role</CardDescription>
          </div>
          <Badge variant="secondary" className="ml-auto capitalize">
            {role.replace(/_/g, " ")}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground mb-4 text-sm">{data.title}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {data.items.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm">
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
