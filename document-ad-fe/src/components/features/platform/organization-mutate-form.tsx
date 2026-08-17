"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  actionInitial,
  type ActionState,
} from "@/lib/actions/platform-action-state";
import {
  createOrganizationAction,
  deleteOrganizationFormAction,
  reactivateOrganizationAction,
  suspendOrganizationAction,
  updateOrganizationAction,
} from "@/lib/actions/platform";
import { ORG_RETENTION_OPTIONS } from "@/lib/platform-staff-roles";
import type {
  PlatformIndustry,
  PlatformOrganization,
} from "@/lib/api/schemas/platform";
import { cn } from "@/lib/utils";

function FieldError({ state }: { state: ActionState }) {
  if (!state.error) return null;
  return (
    <p className="text-destructive text-sm" role="alert">
      {state.error}
    </p>
  );
}

type OrganizationFormProps = {
  businessTypes: PlatformIndustry[];
};

export function OrganizationCreateForm({ businessTypes }: OrganizationFormProps) {
  const [state, formAction, pending] = useActionState(
    createOrganizationAction,
    actionInitial,
  );

  const cannotProvision = businessTypes.length === 0;

  return (
    <form action={formAction} className="max-w-2xl space-y-10">
      <FieldError state={state} />
      <fieldset disabled={cannotProvision} className="min-w-0 space-y-10 border-0 p-0 disabled:opacity-60">
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Organization details</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Company account on the platform — subscription and business profile.
          </p>
        </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-name">Organization name</Label>
        <Input
          id="org-name"
          name="name"
          type="text"
          required
          autoComplete="organization"
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-slug">Slug (optional)</Label>
        <Input
          id="org-slug"
          name="slug"
          type="text"
          className="w-full"
          autoComplete="off"
          placeholder="e.g. acme-brokers (letters, numbers, hyphens)"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-tz">Timezone (IANA)</Label>
        <Input
          id="org-tz"
          name="timezone"
          type="text"
          required
          defaultValue="UTC"
          className="w-full"
          autoComplete="off"
          placeholder="Australia/Sydney"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-ret">Retention</Label>
        <select
          id="org-ret"
          name="retention_profile"
          className={cn(
            "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
          )}
        >
          {ORG_RETENTION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-business-category">Business type</Label>
        <select
          id="org-business-category"
          name="business_category_uuid"
          className={cn(
            "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
          )}
          defaultValue={businessTypes[0]?.id ?? ""}
          required
        >
          {businessTypes.length > 0 ? (
            businessTypes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))
          ) : (
            <option value="" disabled>
              No active business types
            </option>
          )}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-sub-status">Subscription status</Label>
        <select
          id="org-sub-status"
          name="subscription_status"
          className={cn(
            "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
          )}
          defaultValue="trialing"
        >
          <option value="trialing">Trialing</option>
          <option value="active">Active</option>
          <option value="past_due">Past due</option>
          <option value="canceled">Canceled</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="org-plan">Plan code</Label>
          <Input id="org-plan" name="subscription_plan" placeholder="starter-pro" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="org-cycle">Billing cycle</Label>
          <select
            id="org-cycle"
            name="billing_cycle"
            className={cn(
              "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
            )}
            defaultValue="monthly"
          >
            <option value="monthly">Monthly</option>
            <option value="annual">Annual</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="org-monthly-price">MRR (cents)</Label>
          <Input id="org-monthly-price" name="plan_monthly_price_cents" type="number" min={0} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="org-seat-limit">Team seat limit</Label>
          <Input id="org-seat-limit" name="team_member_limit" type="number" min={1} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-health-score">Health score (0-100)</Label>
        <Input id="org-health-score" name="health_score" type="number" min={0} max={100} />
      </div>
      </section>

      <Separator />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Primary admin (login account)
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            This person will be the first administrator who can log into the tenant portal. Use their
            individual work email — not a shared inbox, when possible.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="primary-admin-name">Full name</Label>
          <Input
            id="primary-admin-name"
            name="primary_admin_name"
            type="text"
            required
            autoComplete="name"
            className="w-full"
            placeholder="Jordan Smith"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="primary-admin-email">Email</Label>
          <Input
            id="primary-admin-email"
            name="primary_admin_email"
            type="email"
            required
            autoComplete="email"
            className="w-full"
            placeholder="jordan@brokerage.example"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="primary-admin-password">Password</Label>
            <Input
              id="primary-admin-password"
              name="primary_admin_password"
              type="password"
              autoComplete="new-password"
              className="w-full"
              placeholder="Optional — min 8 characters"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="primary-admin-password-2">Confirm password</Label>
            <Input
              id="primary-admin-password-2"
              name="primary_admin_password_confirmation"
              type="password"
              autoComplete="new-password"
              className="w-full"
              placeholder="Required if password is set"
            />
          </div>
        </div>
        <p className="text-muted-foreground text-xs">
          The primary admin always receives an email: an invitation link if you leave password blank (expires in 7
          days), or a welcome message with the broker portal sign-in URL if you set a password here (the password
          itself is never emailed).
        </p>
      </section>

      <Separator />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Billing (optional)</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Accounts-payable or finance contact — can differ from the primary admin email.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="billing-email">Billing email</Label>
          <Input
            id="billing-email"
            name="billing_email"
            type="email"
            autoComplete="off"
            className="w-full"
            placeholder="billing@brokerage.example"
          />
        </div>
      </section>

      <Button type="submit" disabled={pending || cannotProvision}>
        {pending ? "Creating…" : "Create organization"}
      </Button>
      </fieldset>
    </form>
  );
}

type EditProps = { organization: PlatformOrganization; businessTypes: PlatformIndustry[] };

export function OrganizationEditForm({ organization, businessTypes }: EditProps) {
  const [state, formAction, pending] = useActionState(
    updateOrganizationAction,
    actionInitial,
  );

  const activeTypes = businessTypes.filter((b) => b.status === "active" && b.is_active);
  const current =
    organization.business_category_uuid !== undefined &&
    organization.business_category_uuid !== null
      ? businessTypes.find((b) => b.id === organization.business_category_uuid)
      : undefined;
  const selectPool =
    current && current.status === "archived"
      ? [...activeTypes, current]
      : activeTypes;

  const defaultCategoryId =
    organization.business_category_uuid ??
    businessTypes.find((b) => b.key === organization.business_type)?.id ??
    "";

  return (
    <form action={formAction} className="max-w-md space-y-4">
      <input type="hidden" name="id" value={organization.id} />
      <FieldError state={state} />
      <div className="space-y-1.5">
        <Label htmlFor="edit-name">Name</Label>
        <Input
          id="edit-name"
          name="name"
          type="text"
          required
          defaultValue={organization.name}
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-slug">Slug</Label>
        <Input
          id="edit-slug"
          name="slug"
          type="text"
          required
          defaultValue={organization.slug}
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-tz">Timezone</Label>
        <Input
          id="edit-tz"
          name="timezone"
          type="text"
          required
          defaultValue={organization.timezone}
          className="w-full"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-ret">Retention</Label>
        <select
          id="edit-ret"
          name="retention_profile"
          className={cn(
            "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
          )}
          defaultValue={organization.retention_profile ?? "standard"}
        >
          {ORG_RETENTION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-business-category">Select Business Type</Label>
        <select
          id="edit-business-category"
          name="business_category_uuid"
          className={cn(
            "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
          )}
          defaultValue={defaultCategoryId}
        >
          {selectPool.length > 0 ? (
            selectPool.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
                {item.status === "archived" ? " (archived)" : ""}
              </option>
            ))
          ) : (
            <option value="" disabled>
              No active business types
            </option>
          )}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-sub-status">Subscription status</Label>
        <select
          id="edit-sub-status"
          name="subscription_status"
          className={cn(
            "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
          )}
          defaultValue={organization.subscription_status ?? "trialing"}
        >
          <option value="trialing">Trialing</option>
          <option value="active">Active</option>
          <option value="past_due">Past due</option>
          <option value="canceled">Canceled</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="edit-plan">Plan code</Label>
          <Input
            id="edit-plan"
            name="subscription_plan"
            defaultValue={organization.subscription_plan ?? ""}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-cycle">Billing cycle</Label>
          <select
            id="edit-cycle"
            name="billing_cycle"
            className={cn(
              "border-border bg-background h-9 w-full rounded-md border px-3 text-sm",
            )}
            defaultValue={organization.billing_cycle ?? "monthly"}
          >
            <option value="monthly">Monthly</option>
            <option value="annual">Annual</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="edit-mrr">MRR (cents)</Label>
          <Input
            id="edit-mrr"
            name="plan_monthly_price_cents"
            type="number"
            min={0}
            defaultValue={organization.plan_monthly_price_cents ?? ""}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-seat-limit">Team seat limit</Label>
          <Input
            id="edit-seat-limit"
            name="team_member_limit"
            type="number"
            min={1}
            defaultValue={organization.team_member_limit ?? ""}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-health-score">Health score (0-100)</Label>
        <Input
          id="edit-health-score"
          name="health_score"
          type="number"
          min={0}
          max={100}
          defaultValue={organization.health_score ?? ""}
        />
      </div>
      <Button type="submit" disabled={pending || selectPool.length === 0}>
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}

export function SuspendOrganizationForm({ organizationId }: { organizationId: string }) {
  const [state, formAction, pending] = useActionState(
    suspendOrganizationAction,
    actionInitial,
  );
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={organizationId} />
      {state.error ? (
        <p className="text-destructive text-sm" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="secondary" disabled={pending} size="sm">
        {pending ? "Suspending…" : "Suspend organization"}
      </Button>
    </form>
  );
}

export function ReactivateOrganizationForm({ organizationId }: { organizationId: string }) {
  const [state, formAction, pending] = useActionState(
    reactivateOrganizationAction,
    actionInitial,
  );
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={organizationId} />
      {state.error ? (
        <p className="text-destructive text-sm" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="secondary" disabled={pending} size="sm">
        {pending ? "Reactivating…" : "Reactivate organization"}
      </Button>
    </form>
  );
}

export function DeleteOrganizationForm({
  organizationId,
}: {
  organizationId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteOrganizationFormAction,
    actionInitial,
  );
  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(e) => {
        if (
          !window.confirm(
            "Delete this organization permanently? Fails if any users are still in this tenant.",
          )
        ) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={organizationId} />
      {state.error ? (
        <p className="text-destructive text-sm" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="destructive" disabled={pending} size="sm">
        {pending ? "Removing…" : "Delete organization"}
      </Button>
    </form>
  );
}
