import Link from "next/link";
import { redirect } from "next/navigation";

import { OrganizationCreateForm } from "@/components/features/platform/organization-mutate-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getSession } from "@/lib/auth/session";
import { platformApi } from "@/lib/api/platform.api";
import { canManagePlatformTenants } from "@/lib/permissions";

export default async function NewOrganizationPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!canManagePlatformTenants(session.user)) {
    redirect("/organizations");
  }
  const industries = await platformApi.listDocumentBlueprintIndustries(session.token);
  const selectableBusinessTypes = industries.items.filter(
    (i) => i.status === "active" && i.is_active,
  );

  return (
    <div className="max-w-2xl space-y-6">
      <p className="text-muted-foreground text-sm">
        <Link className="text-primary" href="/organizations">
          ← Organizations
        </Link>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">New organization</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Register the company account and the first administrator who will sign in to the tenant portal.
          Organization and login identity are separate — both are required.
        </p>
      </div>
      {selectableBusinessTypes.length === 0 ? (
        <Alert variant="destructive">
          <AlertTitle>No business types available</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>
              You cannot create a tenant organization until at least one business type is registered and active
              in the platform registry.
            </p>
            <p>
              <Link className="text-primary font-medium underline underline-offset-2" href="/templates/business">
                Open Business registry
              </Link>{" "}
              to add a vertical, then return here.
            </p>
          </AlertDescription>
        </Alert>
      ) : null}
      <OrganizationCreateForm businessTypes={selectableBusinessTypes} />
    </div>
  );
}
