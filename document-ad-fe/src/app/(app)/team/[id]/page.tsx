import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import {
  DeleteOperatorForm,
  OperatorEditForm,
} from "@/components/features/platform/operator-mutate-form";
import { getSession } from "@/lib/auth/session";
import { platformApi } from "@/lib/api/platform.api";
import { ApiError } from "@/lib/api/errors";
import {
  AppPermission,
  canManagePlatformOperators,
  userHasPermission,
} from "@/lib/permissions";

type Props = { params: Promise<{ id: string }> };

export default async function PlatformOperatorDetailPage({ params }: Props) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!userHasPermission(session.user, AppPermission.PlatformOperatorsView)) {
    redirect("/forbidden");
  }
  const { id } = await params;

  let op;
  try {
    op = await platformApi.getOperatorUser(session.token, id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      notFound();
    }
    if (e instanceof ApiError) {
      return <p className="text-destructive text-sm">{e.message}</p>;
    }
    throw e;
  }

  const canEdit = canManagePlatformOperators(session.user);
  const isSelf = op.id === session.user.id;

  return (
    <div className="max-w-2xl space-y-8">
      <p className="text-muted-foreground text-sm">
        <Link className="text-primary" href="/team">
          ← Platform team
        </Link>
      </p>
      <div>
        <h1 className="text-2xl font-semibold">{op.name}</h1>
        <p className="text-muted-foreground text-sm">
          {op.email} ·{" "}
          {op.roles.map((r) => (
            <span
              className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs"
              key={r}
            >
              {r}
            </span>
          ))}
        </p>
      </div>
      {canEdit ? (
        <>
          <div>
            <h2 className="mb-3 text-sm font-medium">Account</h2>
            <OperatorEditForm operator={op} />
          </div>
          <div className="border-destructive/30 space-y-3 rounded-lg border p-4">
            <h2 className="text-destructive text-sm font-medium">Danger zone</h2>
            <DeleteOperatorForm
              operatorId={op.id}
              disabled={isSelf}
              disabledHint="You cannot remove your own account while signed in."
            />
          </div>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">
          You can view this profile but you do not have{" "}
          <code className="text-foreground/90">platform.operators.manage</code> to
          edit it.
        </p>
      )}
    </div>
  );
}
