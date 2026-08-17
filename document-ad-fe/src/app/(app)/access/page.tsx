import { redirect } from "next/navigation";

import { PlatformRoleCapabilities } from "@/components/features/platform/platform-role-capabilities";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSession } from "@/lib/auth/session";
import {
  canAccessPlatformAdminConsole,
  isPlatformAccount,
} from "@/lib/permissions";

export default async function AccessPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (!canAccessPlatformAdminConsole(session.user)) {
    redirect("/forbidden");
  }

  const { user } = session;
  const allPermissions = user.permissions ?? [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Access</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {isPlatformAccount(user)
            ? "Your platform operator roles and the permissions granted by SmartDocs (Spatie + guard sanctum)."
            : "Your roles and effective permissions for this app."}
        </p>
      </div>

      <PlatformRoleCapabilities user={user} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Spatie roles</CardTitle>
          <CardDescription>
            Role names on your account. One primary role is typical; extras may
            be assigned for migration or support.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {user.roles.length === 0 ? (
            <p className="text-muted-foreground text-sm">No roles on record.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {user.roles.map((r) => (
                <li
                  key={r}
                  className="bg-muted text-foreground inline-flex rounded-md border px-2 py-1 text-sm font-mono"
                >
                  {r}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Effective permissions</CardTitle>
          <CardDescription>
            Union of all permission strings (direct and via roles). The API
            enforces the same set as you see here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {allPermissions.length === 0 ? (
            <p className="text-muted-foreground text-sm">No permissions on record.</p>
          ) : (
            <ul className="max-h-80 space-y-1.5 overflow-y-auto font-mono text-sm">
              {allPermissions
                .slice()
                .sort((a, b) => a.localeCompare(b))
                .map((p) => (
                  <li key={p} className="text-muted-foreground break-all">
                    {p}
                  </li>
                ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
