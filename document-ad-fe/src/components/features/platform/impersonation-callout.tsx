"use client";

import { Headphones } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { canImpersonateTenant } from "@/lib/permissions";
import type { AuthUser } from "@/lib/api/schemas/auth";

type Props = { user: AuthUser; organizationName: string; organizationId: string };

/**
 * Shown on org detail for users with `platform.tenants.impersonate`.
 * Acting-as-tenant is enforced by the API via `X-Acting-Organization-Uuid` + broker session.
 */
export function ImpersonationCallout({
  user,
  organizationName,
  organizationId,
}: Props) {
  if (!canImpersonateTenant(user)) {
    return null;
  }

  const broker = process.env.NEXT_PUBLIC_TENANT_APP_URL?.trim() || undefined;
  const brokerHint = broker
    ? `Open the broker app (${broker}) and use the org context / support tools there with this organization UUID.`
    : "Use the broker app with the acting-organization header as documented for support workflows.";

  return (
    <Alert>
      <Headphones className="size-4" aria-hidden />
      <AlertTitle>Support: work as this tenant</AlertTitle>
      <AlertDescription className="space-y-2 text-sm">
        <p>
          You may call tenant APIs with header{" "}
          <code className="bg-muted rounded px-1 py-0.5 text-xs">
            X-Acting-Organization-Uuid: {organizationId}
          </code>{" "}
          for <span className="font-medium">{organizationName}</span>, subject to
          your SmartDocs permissions.
        </p>
        <p className="text-muted-foreground">{brokerHint}</p>
      </AlertDescription>
    </Alert>
  );
}
