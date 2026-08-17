"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  actionInitial,
  type ActionState,
} from "@/lib/actions/platform-action-state";
import { updatePlatformConfigAction } from "@/lib/actions/platform";
import type { PlatformConfig } from "@/lib/api/schemas/platform";

function FieldError({ state }: { state: ActionState }) {
  if (!state.error) return null;
  return (
    <p className="text-destructive text-sm" role="alert">
      {state.error}
    </p>
  );
}

export function PlatformConfigForm({
  config,
  canManageStripe,
}: {
  config: PlatformConfig;
  canManageStripe: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updatePlatformConfigAction,
    actionInitial,
  );

  return (
    <form action={formAction} className="max-w-3xl space-y-6">
      <FieldError state={state} />

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Module toggles</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="toggle_ocr_ops"
              defaultChecked={Boolean(config.module_toggles.ocr_ops)}
            />
            OCR operations center
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="toggle_compliance_hub"
              defaultChecked={Boolean(config.module_toggles.compliance_hub)}
            />
            Compliance hub
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="toggle_growth_analytics"
              defaultChecked={Boolean(config.module_toggles.growth_analytics)}
            />
            Growth analytics
          </label>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Feature flags</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="flag_predictive_churn"
              defaultChecked={Boolean(config.feature_flags.predictive_churn)}
            />
            Predictive churn scoring
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="flag_smart_routing"
              defaultChecked={Boolean(config.feature_flags.smart_routing)}
            />
            Smart OCR provider routing
          </label>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Workflow defaults</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="default-due-days">Default due days</Label>
            <Input
              id="default-due-days"
              name="default_due_days"
              type="number"
              min={1}
              max={365}
              defaultValue={config.workflow_defaults.default_due_days ?? 14}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auto-reminder-days">Auto reminder days</Label>
            <Input
              id="auto-reminder-days"
              name="auto_reminder_days"
              type="number"
              min={0}
              max={90}
              defaultValue={config.workflow_defaults.auto_reminder_days ?? 3}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="escalation-days">Escalation days</Label>
            <Input
              id="escalation-days"
              name="escalation_days"
              type="number"
              min={0}
              max={180}
              defaultValue={config.workflow_defaults.escalation_days ?? 7}
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Messaging + retention defaults</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="sms-provider">SMS provider</Label>
            <Input
              id="sms-provider"
              name="sms_provider"
              defaultValue={config.sms_defaults.provider ?? ""}
              placeholder="twilio"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sms-from-number">SMS from number</Label>
            <Input
              id="sms-from-number"
              name="sms_from_number"
              defaultValue={config.sms_defaults.from_number ?? ""}
              placeholder="+61400000000"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="retention-profile">Retention profile</Label>
            <Input
              id="retention-profile"
              name="retention_profile"
              defaultValue={config.retention_defaults.default_profile ?? "standard"}
            />
          </div>
        </div>
      </section>

      {canManageStripe ? (
        <section className="space-y-3 rounded-lg border p-4">
          <div>
            <h2 className="text-sm font-semibold">Stripe integration</h2>
            <p className="text-muted-foreground text-xs">
              Configure Stripe keys for platform-level payment collection.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="stripe-publishable-key">Publishable key</Label>
              <Input
                id="stripe-publishable-key"
                name="stripe_publishable_key"
                defaultValue={config.stripe_integration.publishable_key ?? ""}
                placeholder="pk_live_..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stripe-secret-key">Secret key</Label>
              <Input
                id="stripe-secret-key"
                name="stripe_secret_key"
                type="password"
                autoComplete="off"
                defaultValue={config.stripe_integration.secret_key ?? ""}
                placeholder="sk_live_..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stripe-webhook-secret">Webhook signing secret</Label>
              <Input
                id="stripe-webhook-secret"
                name="stripe_webhook_signing_secret"
                type="password"
                autoComplete="off"
                defaultValue={config.stripe_integration.webhook_signing_secret ?? ""}
                placeholder="whsec_..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stripe-default-price-id">Default price id</Label>
              <Input
                id="stripe-default-price-id"
                name="stripe_default_price_id"
                defaultValue={config.stripe_integration.default_price_id ?? ""}
                placeholder="price_..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stripe-default-currency">Default currency (ISO-3)</Label>
              <Input
                id="stripe-default-currency"
                name="stripe_default_currency"
                maxLength={3}
                defaultValue={config.stripe_integration.default_currency ?? "AUD"}
                placeholder="AUD"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="stripe_is_active"
                defaultChecked={Boolean(config.stripe_integration.is_active)}
              />
              Stripe payments active
            </label>
          </div>
        </section>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save platform config"}
      </Button>
    </form>
  );
}

