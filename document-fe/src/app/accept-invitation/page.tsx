import { Suspense } from "react";

import { AcceptInvitationForm } from "./accept-invitation-form";

export default function AcceptInvitationPage() {
  return (
    <div className="flex min-h-[70vh] flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Accept invitation</h1>
          <p className="text-muted-foreground text-sm">
            Set a password to activate your administrator account and access your organization.
          </p>
        </div>
        <Suspense
          fallback={<p className="text-muted-foreground text-center text-sm">Loading…</p>}
        >
          <AcceptInvitationForm />
        </Suspense>
      </div>
    </div>
  );
}
