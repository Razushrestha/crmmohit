import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import {
  DeleteOrganizationForm,
  OrganizationEditForm,
} from "@/components/features/platform/organization-mutate-form";
import { getSession } from "@/lib/auth/session";
import { platformApi } from "@/lib/api/platform.api";
import { ApiError } from "@/lib/api/errors";
import { canManagePlatformTenants } from "@/lib/permissions";

type Props = { params: Promise<{ id: string }> };

export default async function EditOrganizationPage({ params }: Props) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!canManagePlatformTenants(session.user)) {
    redirect("/organizations");
  }
  const { id } = await params;

  let org;
  let industries;
  try {
    [org, industries] = await Promise.all([
      platformApi.get(session.token, id),
      platformApi.listDocumentBlueprintIndustries(session.token),
    ]);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      notFound();
    }
    if (e instanceof ApiError) {
      return <p className="text-destructive text-sm">{e.message}</p>;
    }
    throw e;
  }

  return (
    <div className="max-w-2xl space-y-8">
      <p className="text-muted-foreground text-sm">
        <Link className="text-primary" href={`/organizations/${id}`}>
          ← {org.name}
        </Link>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">Edit organization</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Update tenant directory fields. Slug must stay unique.
        </p>
      </div>
      <OrganizationEditForm organization={org} businessTypes={industries.items} />
      <div className="border-destructive/30 space-y-3 rounded-lg border p-4">
        <h2 className="text-destructive text-sm font-medium">Danger zone</h2>
        <p className="text-muted-foreground text-sm">
          Soft-deletes the tenant only when it has no users. Otherwise the API
          returns an error.
        </p>
        <DeleteOrganizationForm organizationId={org.id} />
      </div>
    </div>
  );
}
