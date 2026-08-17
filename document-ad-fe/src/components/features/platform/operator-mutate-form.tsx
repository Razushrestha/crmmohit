"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  actionInitial,
  type ActionState,
} from "@/lib/actions/platform-action-state";
import {
  createOperatorUserAction,
  deleteOperatorUserFormAction,
  updateOperatorUserAction,
} from "@/lib/actions/platform";
import { PLATFORM_STAFF_ROLE_OPTIONS } from "@/lib/platform-staff-roles";
import type { PlatformOperatorUser } from "@/lib/api/schemas/platform";
import { cn } from "@/lib/utils";

function FieldError({ state }: { state: ActionState }) {
  if (!state.error) return null;
  return (
    <p className="text-destructive text-sm" role="alert">
      {state.error}
    </p>
  );
}

export function OperatorCreateForm() {
  const [state, formAction, pending] = useActionState(
    createOperatorUserAction,
    actionInitial,
  );

  return (
    <form action={formAction} className="max-w-md space-y-4">
      <FieldError state={state} />
      <div className="space-y-1.5">
        <Label htmlFor="op-name">Name</Label>
        <Input id="op-name" name="name" type="text" required className="w-full" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="op-email">Email</Label>
        <Input
          id="op-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="op-pw">Password</Label>
        <Input
          id="op-pw"
          name="password"
          type="password"
          required
          autoComplete="new-password"
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="op-pw2">Confirm password</Label>
        <Input
          id="op-pw2"
          name="password_confirmation"
          type="password"
          required
          autoComplete="new-password"
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="op-role">Role</Label>
        <select
          id="op-role"
          name="role"
          required
          className={cn(
            "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
          )}
          defaultValue="platform_viewer"
        >
          {PLATFORM_STAFF_ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create platform user"}
      </Button>
    </form>
  );
}

type EditProps = {
  operator: PlatformOperatorUser;
};

export function OperatorEditForm({ operator }: EditProps) {
  const [state, formAction, pending] = useActionState(
    updateOperatorUserAction,
    actionInitial,
  );
  const role = operator.roles[0] ?? "platform_viewer";

  return (
    <form action={formAction} className="max-w-md space-y-4">
      <input type="hidden" name="id" value={operator.id} />
      <FieldError state={state} />
      <div className="space-y-1.5">
        <Label htmlFor="e-name">Name</Label>
        <Input
          id="e-name"
          name="name"
          type="text"
          required
          defaultValue={operator.name}
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="e-email">Email</Label>
        <Input
          id="e-email"
          name="email"
          type="email"
          required
          defaultValue={operator.email}
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="e-pw">New password (optional)</Label>
        <Input
          id="e-pw"
          name="password"
          type="password"
          autoComplete="new-password"
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="e-pw2">Confirm new password</Label>
        <Input
          id="e-pw2"
          name="password_confirmation"
          type="password"
          autoComplete="new-password"
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="e-role">Role</Label>
        <select
          id="e-role"
          name="role"
          required
          className={cn(
            "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
          )}
          defaultValue={role}
        >
          {PLATFORM_STAFF_ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}

type DeleteOpProps = {
  operatorId: string;
  disabled?: boolean;
  disabledHint?: string;
};

export function DeleteOperatorForm({ operatorId, disabled, disabledHint }: DeleteOpProps) {
  const [state, formAction, pending] = useActionState(
    deleteOperatorUserFormAction,
    actionInitial,
  );

  if (disabled) {
    return (
      <p className="text-muted-foreground text-sm">
        {disabledHint ?? "This action is not available for your account."}
      </p>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(e) => {
        if (
          !window.confirm(
            "Remove this platform user? They can no longer sign in to the platform admin console.",
          )
        ) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={operatorId} />
      {state.error ? (
        <p className="text-destructive text-sm" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="destructive" disabled={pending} size="sm">
        {pending ? "Removing…" : "Remove user"}
      </Button>
    </form>
  );
}
